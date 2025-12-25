/**
 * Circuit Breaker Pattern Implementation
 * 
 * Prevents repeatedly hitting failing pNodes by:
 * - Opening circuit after N consecutive failures
 * - Allowing test requests after cooldown period
 * - Closing circuit after successful requests
 */

import type { CircuitState, HostHealth, CircuitBreakerConfig } from './types.js';

const DEFAULT_CONFIG: CircuitBreakerConfig = {
  failureThreshold: 5,        // Open after 5 consecutive failures
  successThreshold: 2,        // Close after 2 consecutive successes in half-open
  openDurationMs: 30000,      // Stay open for 30 seconds
  halfOpenMaxAttempts: 3,     // Max 3 attempts in half-open before reopening
};

/**
 * Circuit breaker for a single host
 */
export class CircuitBreaker {
  private state: CircuitState = 'closed';
  private consecutiveFailures = 0;
  private consecutiveSuccesses = 0;
  private halfOpenAttempts = 0;
  private lastFailureTime: Date | null = null;
  private lastSuccessTime: Date | null = null;
  private lastError: string | null = null;
  private openedAt: Date | null = null;
  private totalRequests = 0;
  private successfulRequests = 0;
  private responseTimes: number[] = [];
  private readonly maxResponseTimeSamples = 100;

  constructor(
    public readonly host: string,
    public readonly port: number,
    private config: CircuitBreakerConfig = DEFAULT_CONFIG
  ) {}

  /**
   * Check if a request should be allowed
   */
  canAttempt(): boolean {
    if (this.state === 'closed') {
      return true;
    }

    if (this.state === 'open') {
      // Check if we should transition to half-open
      if (this.shouldTransitionToHalfOpen()) {
        this.state = 'half-open';
        this.halfOpenAttempts = 0;
        return true;
      }
      return false;
    }

    // Half-open: allow limited attempts
    if (this.state === 'half-open') {
      if (this.halfOpenAttempts < this.config.halfOpenMaxAttempts) {
        return true;
      }
      // Too many half-open attempts, reopen
      this.open('Too many half-open attempts');
      return false;
    }

    return false;
  }

  /**
   * Record a successful request
   */
  recordSuccess(responseTimeMs: number): void {
    this.totalRequests++;
    this.successfulRequests++;
    this.consecutiveSuccesses++;
    this.consecutiveFailures = 0;
    this.lastSuccessTime = new Date();
    this.recordResponseTime(responseTimeMs);

    if (this.state === 'half-open') {
      this.halfOpenAttempts++;
      if (this.consecutiveSuccesses >= this.config.successThreshold) {
        this.close();
      }
    }
  }

  /**
   * Record a failed request
   */
  recordFailure(error: string): void {
    this.totalRequests++;
    this.consecutiveFailures++;
    this.consecutiveSuccesses = 0;
    this.lastFailureTime = new Date();
    this.lastError = error;

    if (this.state === 'half-open') {
      this.halfOpenAttempts++;
      // Immediate reopen on failure in half-open
      this.open(error);
      return;
    }

    if (this.state === 'closed') {
      if (this.consecutiveFailures >= this.config.failureThreshold) {
        this.open(error);
      }
    }
  }

  /**
   * Open the circuit (stop allowing requests)
   */
  private open(reason: string): void {
    this.state = 'open';
    this.openedAt = new Date();
    this.lastError = reason;
    console.log(`[CircuitBreaker] OPEN for ${this.host}:${this.port} - ${reason}`);
  }

  /**
   * Close the circuit (resume normal operation)
   */
  private close(): void {
    this.state = 'closed';
    this.openedAt = null;
    this.consecutiveFailures = 0;
    this.halfOpenAttempts = 0;
    console.log(`[CircuitBreaker] CLOSED for ${this.host}:${this.port} - Node recovered`);
  }

  /**
   * Check if we should transition from open to half-open
   */
  private shouldTransitionToHalfOpen(): boolean {
    if (!this.openedAt) return false;
    const elapsed = Date.now() - this.openedAt.getTime();
    return elapsed >= this.config.openDurationMs;
  }

  /**
   * Record response time for averaging
   */
  private recordResponseTime(ms: number): void {
    this.responseTimes.push(ms);
    if (this.responseTimes.length > this.maxResponseTimeSamples) {
      this.responseTimes.shift();
    }
  }

  /**
   * Get average response time
   */
  getAvgResponseTime(): number {
    if (this.responseTimes.length === 0) return 0;
    const sum = this.responseTimes.reduce((a, b) => a + b, 0);
    return Math.round(sum / this.responseTimes.length);
  }

  /**
   * Get success rate as percentage
   */
  getSuccessRate(): number {
    if (this.totalRequests === 0) return 100;
    return Math.round((this.successfulRequests / this.totalRequests) * 100);
  }

  /**
   * Check if host is considered healthy
   */
  isHealthy(): boolean {
    return this.state === 'closed' && this.consecutiveFailures < 2;
  }

  /**
   * Get current health status
   */
  getHealth(): HostHealth {
    return {
      host: this.host,
      port: this.port,
      state: this.state,
      consecutiveFailures: this.consecutiveFailures,
      consecutiveSuccesses: this.consecutiveSuccesses,
      lastSuccess: this.lastSuccessTime,
      lastFailure: this.lastFailureTime,
      lastError: this.lastError,
      totalRequests: this.totalRequests,
      successfulRequests: this.successfulRequests,
      avgResponseTimeMs: this.getAvgResponseTime(),
      isHealthy: this.isHealthy(),
    };
  }

  /**
   * Get current state
   */
  getState(): CircuitState {
    // Check if we should auto-transition to half-open when queried
    if (this.state === 'open' && this.shouldTransitionToHalfOpen()) {
      this.state = 'half-open';
      this.halfOpenAttempts = 0;
    }
    return this.state;
  }

  /**
   * Force reset the circuit breaker
   */
  reset(): void {
    this.state = 'closed';
    this.consecutiveFailures = 0;
    this.consecutiveSuccesses = 0;
    this.halfOpenAttempts = 0;
    this.openedAt = null;
    this.lastError = null;
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<CircuitBreakerConfig>): void {
    this.config = { ...this.config, ...config };
  }
}

/**
 * Circuit breaker registry - manages breakers for multiple hosts
 */
export class CircuitBreakerRegistry {
  private breakers = new Map<string, CircuitBreaker>();
  private config: CircuitBreakerConfig;

  constructor(config: Partial<CircuitBreakerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Get or create a circuit breaker for a host
   */
  getBreaker(host: string, port: number): CircuitBreaker {
    const key = `${host}:${port}`;
    let breaker = this.breakers.get(key);
    
    if (!breaker) {
      breaker = new CircuitBreaker(host, port, this.config);
      this.breakers.set(key, breaker);
    }
    
    return breaker;
  }

  /**
   * Check if a request to a host should be allowed
   */
  canAttempt(host: string, port: number): boolean {
    return this.getBreaker(host, port).canAttempt();
  }

  /**
   * Record a successful request
   */
  recordSuccess(host: string, port: number, responseTimeMs: number): void {
    this.getBreaker(host, port).recordSuccess(responseTimeMs);
  }

  /**
   * Record a failed request
   */
  recordFailure(host: string, port: number, error: string): void {
    this.getBreaker(host, port).recordFailure(error);
  }

  /**
   * Get all healthy hosts
   */
  getHealthyHosts(): HostHealth[] {
    return Array.from(this.breakers.values())
      .filter((b) => b.isHealthy())
      .map((b) => b.getHealth());
  }

  /**
   * Get all unhealthy hosts
   */
  getUnhealthyHosts(): HostHealth[] {
    return Array.from(this.breakers.values())
      .filter((b) => !b.isHealthy())
      .map((b) => b.getHealth());
  }

  /**
   * Get health status for all hosts
   */
  getAllHealth(): HostHealth[] {
    return Array.from(this.breakers.values()).map((b) => b.getHealth());
  }

  /**
   * Get summary statistics
   */
  getStats(): {
    total: number;
    healthy: number;
    unhealthy: number;
    open: number;
    halfOpen: number;
    closed: number;
  } {
    const breakers = Array.from(this.breakers.values());
    return {
      total: breakers.length,
      healthy: breakers.filter((b) => b.isHealthy()).length,
      unhealthy: breakers.filter((b) => !b.isHealthy()).length,
      open: breakers.filter((b) => b.getState() === 'open').length,
      halfOpen: breakers.filter((b) => b.getState() === 'half-open').length,
      closed: breakers.filter((b) => b.getState() === 'closed').length,
    };
  }

  /**
   * Reset all circuit breakers
   */
  resetAll(): void {
    this.breakers.forEach((b) => b.reset());
  }

  /**
   * Reset a specific host
   */
  reset(host: string, port: number): void {
    this.getBreaker(host, port).reset();
  }

  /**
   * Remove a host from the registry
   */
  remove(host: string, port: number): boolean {
    return this.breakers.delete(`${host}:${port}`);
  }

  /**
   * Clear all hosts
   */
  clear(): void {
    this.breakers.clear();
  }

  /**
   * Update global configuration
   */
  updateConfig(config: Partial<CircuitBreakerConfig>): void {
    this.config = { ...this.config, ...config };
    this.breakers.forEach((b) => b.updateConfig(config));
  }
}

// Global singleton instance
export const circuitBreakerRegistry = new CircuitBreakerRegistry();
