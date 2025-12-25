/**
 * Connection Pool Manager
 * 
 * Manages a pool of pRPC connections with:
 * - Health tracking per host
 * - Automatic failover to healthy nodes
 * - Background health checks
 * - Circuit breaker integration
 */

import { config } from '../config/index.js';
import { CircuitBreakerRegistry, circuitBreakerRegistry } from './circuit-breaker.js';
import type { 
  PoolStats, 
  HostHealth, 
  QueryResult,
  ConnectionPoolConfig 
} from './types.js';

const DEFAULT_POOL_CONFIG: ConnectionPoolConfig = {
  maxConnectionsPerHost: 5,
  healthCheckIntervalMs: 60000,    // 1 minute
  requestTimeoutMs: 10000,         // 10 seconds
  retryAttempts: 2,
  retryDelayMs: 1000,
};

/**
 * Represents a connection to a pNode
 */
interface PooledConnection {
  host: string;
  port: number;
  lastUsed: Date;
  inUse: boolean;
}

/**
 * Connection pool for pRPC clients
 */
export class ConnectionPool {
  private connections = new Map<string, PooledConnection[]>();
  private circuitBreakers: CircuitBreakerRegistry;
  private config: ConnectionPoolConfig;
  private healthCheckInterval: ReturnType<typeof setInterval> | null = null;
  private seedNodes: string[];

  constructor(
    seedNodes: string[],
    circuitBreakers: CircuitBreakerRegistry = circuitBreakerRegistry,
    poolConfig: Partial<ConnectionPoolConfig> = {}
  ) {
    this.seedNodes = seedNodes;
    this.circuitBreakers = circuitBreakers;
    this.config = { ...DEFAULT_POOL_CONFIG, ...poolConfig };
  }

  /**
   * Start the connection pool with background health checks
   */
  start(): void {
    // Initialize connections for seed nodes
    for (const host of this.seedNodes) {
      this.initializeHost(host, config.prpcPort);
    }

    // Start background health checks
    if (!this.healthCheckInterval) {
      this.healthCheckInterval = setInterval(
        () => this.runHealthChecks(),
        this.config.healthCheckIntervalMs
      );
      console.log(`[ConnectionPool] Started with ${this.seedNodes.length} seed nodes`);
    }
  }

  /**
   * Stop the connection pool
   */
  stop(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
    }
    this.connections.clear();
    console.log('[ConnectionPool] Stopped');
  }

  /**
   * Initialize connections for a host
   */
  private initializeHost(host: string, port: number): void {
    const key = `${host}:${port}`;
    if (!this.connections.has(key)) {
      this.connections.set(key, []);
      // Pre-create the circuit breaker
      this.circuitBreakers.getBreaker(host, port);
    }
  }

  /**
   * Add a new host to the pool
   */
  addHost(host: string, port: number = config.prpcPort): void {
    this.initializeHost(host, port);
  }

  /**
   * Remove a host from the pool
   */
  removeHost(host: string, port: number = config.prpcPort): void {
    const key = `${host}:${port}`;
    this.connections.delete(key);
    this.circuitBreakers.remove(host, port);
  }

  /**
   * Get a healthy host for making requests
   * Returns the healthiest available host
   */
  getHealthyHost(): { host: string; port: number } | null {
    const healthyHosts = this.circuitBreakers.getHealthyHosts();
    
    if (healthyHosts.length === 0) {
      // No healthy hosts, try to find one in half-open state
      const allHealth = this.circuitBreakers.getAllHealth();
      const halfOpen = allHealth.filter((h) => h.state === 'half-open');
      if (halfOpen.length > 0) {
        // Return the one with best success rate
        const sorted = halfOpen.sort((a, b) => {
          const rateA = a.totalRequests > 0 ? a.successfulRequests / a.totalRequests : 0;
          const rateB = b.totalRequests > 0 ? b.successfulRequests / b.totalRequests : 0;
          return rateB - rateA;
        });
        const best = sorted[0];
        if (best) {
          return { host: best.host, port: best.port };
        }
      }
      return null;
    }

    // Sort by success rate and response time
    const sorted = healthyHosts.sort((a, b) => {
      // Prioritize success rate
      const rateA = a.totalRequests > 0 ? a.successfulRequests / a.totalRequests : 1;
      const rateB = b.totalRequests > 0 ? b.successfulRequests / b.totalRequests : 1;
      if (rateA !== rateB) return rateB - rateA;
      
      // Then by response time
      return a.avgResponseTimeMs - b.avgResponseTimeMs;
    });

    const best = sorted[0];
    if (best) {
      return { host: best.host, port: best.port };
    }
    return null;
  }

  /**
   * Get all available hosts (healthy and half-open)
   */
  getAvailableHosts(): Array<{ host: string; port: number; health: HostHealth }> {
    return this.circuitBreakers.getAllHealth()
      .filter((h) => h.state !== 'open')
      .map((h) => ({
        host: h.host,
        port: h.port,
        health: h,
      }));
  }

  /**
   * Execute a request with automatic failover
   */
  async executeWithFailover<T>(
    requestFn: (host: string, port: number) => Promise<T>
  ): Promise<QueryResult<T>> {
    const startTime = Date.now();
    let lastError = 'No healthy hosts available';

    // Try healthy hosts first
    const availableHosts = this.getAvailableHosts();
    
    for (const { host, port } of availableHosts) {
      if (!this.circuitBreakers.canAttempt(host, port)) {
        continue;
      }

      try {
        const result = await requestFn(host, port);
        const latencyMs = Date.now() - startTime;
        
        this.circuitBreakers.recordSuccess(host, port, latencyMs);
        
        return {
          success: true,
          data: result,
          latencyMs,
          timestamp: new Date(),
        };
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        this.circuitBreakers.recordFailure(host, port, errorMsg);
        lastError = errorMsg;
        // Continue to next host
      }
    }

    return {
      success: false,
      error: lastError,
      latencyMs: Date.now() - startTime,
      timestamp: new Date(),
    };
  }

  /**
   * Run health checks on all hosts
   */
  private async runHealthChecks(): Promise<void> {
    console.log('[ConnectionPool] Running health checks...');
    
    const hosts = Array.from(this.connections.keys());
    let healthy = 0;
    let unhealthy = 0;

    for (const key of hosts) {
      const [host, portStr] = key.split(':');
      const port = parseInt(portStr ?? '6000', 10);
      
      if (!host) continue;

      const breaker = this.circuitBreakers.getBreaker(host, port);
      
      // Skip open circuits (they have their own timeout)
      if (breaker.getState() === 'open') {
        unhealthy++;
        continue;
      }

      // Try a quick ping
      try {
        const startTime = Date.now();
        const response = await this.pingHost(host, port);
        const latencyMs = Date.now() - startTime;
        
        if (response) {
          breaker.recordSuccess(latencyMs);
          healthy++;
        } else {
          breaker.recordFailure('Ping returned false');
          unhealthy++;
        }
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        breaker.recordFailure(errorMsg);
        unhealthy++;
      }
    }

    console.log(`[ConnectionPool] Health check complete: ${healthy} healthy, ${unhealthy} unhealthy`);
  }

  /**
   * Ping a host to check if it's alive
   */
  private async pingHost(host: string, port: number): Promise<boolean> {
    // eslint-disable-next-line no-undef
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    try {
      // eslint-disable-next-line no-undef
      const response = await fetch(`http://${host}:${port}/rpc`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'get-version',
        }),
        signal: controller.signal,
      });
      return response.ok;
    } catch {
      return false;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Force a health check on a specific host
   */
  async checkHost(host: string, port: number = config.prpcPort): Promise<HostHealth> {
    const breaker = this.circuitBreakers.getBreaker(host, port);
    
    try {
      const startTime = Date.now();
      const response = await this.pingHost(host, port);
      const latencyMs = Date.now() - startTime;
      
      if (response) {
        breaker.recordSuccess(latencyMs);
      } else {
        breaker.recordFailure('Ping returned false');
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      breaker.recordFailure(errorMsg);
    }

    return breaker.getHealth();
  }

  /**
   * Get pool statistics
   */
  getStats(): PoolStats {
    const stats = this.circuitBreakers.getStats();
    const allHealth = this.circuitBreakers.getAllHealth();
    
    const avgSuccessRate = allHealth.length > 0
      ? allHealth.reduce((sum, h) => {
          const rate = h.totalRequests > 0 ? h.successfulRequests / h.totalRequests : 1;
          return sum + rate;
        }, 0) / allHealth.length * 100
      : 100;

    const avgResponseTime = allHealth.length > 0
      ? allHealth.reduce((sum, h) => sum + h.avgResponseTimeMs, 0) / allHealth.length
      : 0;

    return {
      totalHosts: stats.total,
      healthyHosts: stats.healthy,
      unhealthyHosts: stats.unhealthy,
      openCircuits: stats.open,
      halfOpenCircuits: stats.halfOpen,
      closedCircuits: stats.closed,
      avgSuccessRate: Math.round(avgSuccessRate * 10) / 10,
      avgResponseTimeMs: Math.round(avgResponseTime),
    };
  }

  /**
   * Get all host health statuses
   */
  getAllHostHealth(): HostHealth[] {
    return this.circuitBreakers.getAllHealth();
  }

  /**
   * Reset all circuit breakers
   */
  resetAll(): void {
    this.circuitBreakers.resetAll();
    console.log('[ConnectionPool] All circuit breakers reset');
  }

  /**
   * Reset a specific host
   */
  resetHost(host: string, port: number = config.prpcPort): void {
    this.circuitBreakers.reset(host, port);
  }
}

// Create singleton instance with seed nodes from config
let connectionPoolInstance: ConnectionPool | null = null;

export function getConnectionPool(): ConnectionPool {
  if (!connectionPoolInstance) {
    connectionPoolInstance = new ConnectionPool(config.seedNodes);
  }
  return connectionPoolInstance;
}

export function startConnectionPool(): void {
  getConnectionPool().start();
}

export function stopConnectionPool(): void {
  if (connectionPoolInstance) {
    connectionPoolInstance.stop();
    connectionPoolInstance = null;
  }
}
