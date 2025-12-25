import { config } from '../config/index.js';
import { circuitBreakerRegistry } from './circuit-breaker.js';
import type {
  PodWithStats,
  GetPodsWithStatsResponse,
  PNodeVersion,
  PNodeDetailedStats,
  PNodePeers,
  JsonRpcRequest,
  JsonRpcResponse,
  NormalizedPodStats,
  QueryResult,
} from './types.js';

// Re-export types for backward compatibility
export type { PodWithStats, GetPodsWithStatsResponse, PNodeVersion };

// Known seed nodes for initial discovery (pNodes with open pRPC ports)
// Updated with fresh public pNodes (2024)
// Note: These use the pRPC port (6000), not the gossip port (9001)
export const SEED_NODES = [
  '173.212.207.32',
  '152.53.236.91',
  '62.171.138.27',
  '89.123.115.81',
  '45.151.122.77',
  '161.97.185.116',
  '192.190.136.28',
  '173.249.3.118',
] as const;

// Default pRPC port for pNodes v0.7.0+
export const DEFAULT_PRPC_PORT = config.prpcPort;

export class PRPCClient {
  private host: string;
  private port: number;
  private requestId: number = 0;
  private useCircuitBreaker: boolean;

  constructor(host: string, port: number = DEFAULT_PRPC_PORT, useCircuitBreaker = true) {
    this.host = host;
    this.port = port;
    this.useCircuitBreaker = useCircuitBreaker;
  }

  private get endpoint(): string {
    return `http://${this.host}:${this.port}/rpc`;
  }

  /**
   * Check if the circuit breaker allows this request
   */
  private checkCircuitBreaker(): boolean {
    if (!this.useCircuitBreaker) return true;
    return circuitBreakerRegistry.canAttempt(this.host, this.port);
  }

  /**
   * Record success with the circuit breaker
   */
  private recordSuccess(latencyMs: number): void {
    if (this.useCircuitBreaker) {
      circuitBreakerRegistry.recordSuccess(this.host, this.port, latencyMs);
    }
  }

  /**
   * Record failure with the circuit breaker
   */
  private recordFailure(error: string): void {
    if (this.useCircuitBreaker) {
      circuitBreakerRegistry.recordFailure(this.host, this.port, error);
    }
  }

  private async call<T>(method: string, params?: unknown[], timeoutMs?: number): Promise<T> {
    // Check circuit breaker first
    if (!this.checkCircuitBreaker()) {
      throw new Error(`pRPC circuit open: ${this.host}:${this.port} - Node marked as unhealthy`);
    }

    const timeout = timeoutMs ?? config.prpcTimeout;
    const startTime = Date.now();
    const request: JsonRpcRequest = {
      jsonrpc: '2.0',
      id: ++this.requestId,
      method,
      params,
    };

    // eslint-disable-next-line no-undef
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      // eslint-disable-next-line no-undef
      const response = await fetch(this.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
        signal: controller.signal,
      });

      if (!response.ok) {
        const error = `pRPC HTTP error: ${response.status} ${response.statusText}`;
        this.recordFailure(error);
        throw new Error(error);
      }

      const json = (await response.json()) as JsonRpcResponse<T>;

      if (json.error) {
        const error = `pRPC error ${json.error.code}: ${json.error.message}`;
        this.recordFailure(error);
        throw new Error(error);
      }

      if (json.result === undefined) {
        const error = 'pRPC response missing result';
        this.recordFailure(error);
        throw new Error(error);
      }

      // Record success
      const latencyMs = Date.now() - startTime;
      this.recordSuccess(latencyMs);

      return json.result;
    } catch (error) {
      // Provide more detailed error information
      if (error instanceof Error) {
        if (error.name === 'AbortError' || error.message.includes('aborted')) {
          const errMsg = `pRPC timeout after ${timeout}ms connecting to ${this.endpoint}`;
          this.recordFailure(errMsg);
          throw new Error(errMsg);
        }
        if (error.message.includes('ECONNREFUSED') || error.message.includes('fetch failed')) {
          const errMsg = `pRPC connection refused: ${this.host}:${this.port} - Node may be offline or firewall blocking`;
          this.recordFailure(errMsg);
          throw new Error(errMsg);
        }
        // For other errors that weren't already recorded
        if (!error.message.includes('circuit open')) {
          this.recordFailure(error.message);
        }
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Get all pods with their stats from this pNode
   * This is the main method for v0.7.0+ pNodes
   */
  async getPodsWithStats(): Promise<PodWithStats[]> {
    const result = await this.call<PodWithStats[] | GetPodsWithStatsResponse>('get-pods-with-stats');
    
    // Handle both array response and object with pods property
    if (Array.isArray(result)) {
      return result;
    }
    return result.pods ?? [];
  }

  /**
   * Get the version of this pNode
   */
  async getVersion(): Promise<PNodeVersion> {
    return this.call<PNodeVersion>('get-version');
  }

  /**
   * Get a single pod's stats (less data, more efficient for polling individual nodes)
   * Uses get-pod-with-stats method - returns less info than get-pods-with-stats
   */
  async getPodWithStats(): Promise<PodWithStats> {
    return this.call<PodWithStats>('get-pod-with-stats');
  }

  /**
   * Get detailed stats (most comprehensive, only works on public nodes)
   * Uses get-stats method - returns the most stats but requires public node
   */
  async getStats(): Promise<PNodeDetailedStats> {
    return this.call<PNodeDetailedStats>('get-stats');
  }

  /**
   * Get peers list
   */
  async getPeers(): Promise<PNodePeers> {
    return this.call<PNodePeers>('get-peers');
  }

  /**
   * Get node info
   */
  async getInfo(): Promise<Record<string, unknown>> {
    return this.call<Record<string, unknown>>('get-info');
  }

  /**
   * Check if the pNode is reachable
   */
  async ping(): Promise<boolean> {
    try {
      await this.getVersion();
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Ping with latency measurement
   */
  async pingWithLatency(): Promise<{ reachable: boolean; latencyMs: number }> {
    const startTime = Date.now();
    try {
      await this.getVersion();
      return {
        reachable: true,
        latencyMs: Date.now() - startTime,
      };
    } catch {
      return {
        reachable: false,
        latencyMs: Date.now() - startTime,
      };
    }
  }

  /**
   * Get the host address
   */
  getHost(): string {
    return this.host;
  }

  /**
   * Get the port
   */
  getPort(): number {
    return this.port;
  }

  /**
   * Check if circuit breaker is healthy for this host
   */
  isCircuitHealthy(): boolean {
    if (!this.useCircuitBreaker) return true;
    return circuitBreakerRegistry.getBreaker(this.host, this.port).isHealthy();
  }
}

/**
 * Parse address string "ip:port" into components
 */
export function parseAddress(address: string): { ip: string; port: number } | null {
  const match = address.match(/^([^:]+):(\d+)$/);
  if (!match) return null;
  const ip = match[1];
  const portStr = match[2];
  if (!ip || !portStr) return null;
  return {
    ip,
    port: parseInt(portStr, 10),
  };
}

/**
 * Query a specific pNode and get all pods with stats
 */
export async function queryPNode(ipAddress: string, port: number = DEFAULT_PRPC_PORT): Promise<{
  success: boolean;
  pods?: PodWithStats[];
  error?: string;
}> {
  const client = new PRPCClient(ipAddress, port);

  try {
    const pods = await client.getPodsWithStats();
    return {
      success: true,
      pods,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Query a single pNode for its own stats (find itself in the pods list)
 * Includes retry logic with exponential backoff
 */
export async function queryPNodeStats(ipAddress: string, port: number = DEFAULT_PRPC_PORT): Promise<{
  success: boolean;
  stats?: PodWithStats;
  allPods?: PodWithStats[];
  error?: string;
}> {
  const client = new PRPCClient(ipAddress, port);
  const maxRetries = config.prpcRetries;
  const baseDelay = config.prpcRetryDelay;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      // Use singular method for efficiency (less data, faster)
      const podStats = await client.getPodWithStats();
      
      // Parse address to verify it matches
      const parsed = parseAddress(podStats.address);
      const matches = parsed?.ip === ipAddress;

      return {
        success: true,
        stats: matches ? podStats : undefined,
        allPods: undefined, // Not available with singular method
      };
    } catch (error) {
      const isLastAttempt = attempt === maxRetries;
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      // Don't retry on certain errors (authentication, not found, etc.)
      const isNonRetryableError = 
        errorMessage.includes('401') ||
        errorMessage.includes('403') ||
        errorMessage.includes('404') ||
        errorMessage.includes('authentication');

      if (isLastAttempt || isNonRetryableError) {
        return {
          success: false,
          error: errorMessage,
        };
      }

      // Exponential backoff: wait before retrying
      const delay = baseDelay * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  // Should never reach here, but TypeScript needs it
  return {
    success: false,
    error: 'Max retries exceeded',
  };
}

/**
 * Discover all pNodes by querying seed nodes
 */
export async function discoverFromSeedNodes(): Promise<{
  pods: PodWithStats[];
  queriedNodes: number;
  successfulNodes: number;
}> {
  const allPods = new Map<string, PodWithStats>();
  let successfulNodes = 0;

  // Query each seed node
  for (const seedIp of SEED_NODES) {
    try {
      const result = await queryPNode(seedIp);
      if (result.success && result.pods) {
        successfulNodes++;
        for (const pod of result.pods) {
          // Use pubkey as unique key to avoid duplicates
          if (!allPods.has(pod.pubkey)) {
            allPods.set(pod.pubkey, pod);
          }
        }
      }
    } catch (error) {
      console.error(`Failed to query seed node ${seedIp}:`, error);
    }
  }

  return {
    pods: Array.from(allPods.values()),
    queriedNodes: SEED_NODES.length,
    successfulNodes,
  };
}

/**
 * Convert PodWithStats to a normalized format for storage
 */
export function normalizePodStats(pod: PodWithStats): NormalizedPodStats {
  const parsed = parseAddress(pod.address);
  
  return {
    pubkey: pod.pubkey,
    ipAddress: parsed?.ip ?? '',
    port: parsed?.port ?? 0,
    rpcPort: pod.rpc_port,
    version: pod.version,
    isPublic: pod.is_public,
    lastSeenTimestamp: new Date(pod.last_seen_timestamp * 1000),
    storageCommitted: pod.storage_committed,
    storageUsed: pod.storage_used,
    storageUsagePercent: pod.storage_usage_percent,
    uptimeSeconds: pod.uptime,
  };
}

/**
 * Query with circuit breaker and latency tracking
 */
export async function queryPNodeWithMetrics(
  ipAddress: string,
  port: number = DEFAULT_PRPC_PORT
): Promise<QueryResult<PodWithStats[]>> {
  const client = new PRPCClient(ipAddress, port);
  const startTime = Date.now();

  try {
    const pods = await client.getPodsWithStats();
    return {
      success: true,
      data: pods,
      latencyMs: Date.now() - startTime,
      timestamp: new Date(),
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      latencyMs: Date.now() - startTime,
      timestamp: new Date(),
    };
  }
}
