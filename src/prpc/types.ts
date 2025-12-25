/**
 * pRPC Types - All type definitions for pNode RPC communication
 */

// =============================================================================
// Pod and Node Types
// =============================================================================

/**
 * Pod with stats from get-pods-with-stats or get-pod-with-stats
 */
export interface PodWithStats {
  address: string;           // "ip:port"
  is_public: boolean;
  last_seen_timestamp: number;
  pubkey: string;
  rpc_port: number;
  storage_committed: number; // bytes
  storage_usage_percent: number;
  storage_used: number;      // bytes
  uptime: number;            // seconds
  version: string;
}

/**
 * Response wrapper for get-pods-with-stats
 */
export interface GetPodsWithStatsResponse {
  pods: PodWithStats[];
}

/**
 * pNode version information
 */
export interface PNodeVersion {
  version: string;
  commit?: string;
  buildTime?: string;
}

/**
 * Extended pNode info with additional metrics
 */
export interface PNodeInfo {
  version: string;
  pubkey: string;
  uptime: number;
  peers_count: number;
  storage_total: number;
  storage_used: number;
}

/**
 * Detailed pNode stats (from get-stats method)
 */
export interface PNodeDetailedStats {
  cpu_usage: number;
  memory_usage: number;
  disk_usage: number;
  network_in: number;
  network_out: number;
  requests_handled: number;
  connections_active: number;
  latency_avg_ms: number;
}

/**
 * Peer information
 */
export interface PNodePeer {
  address: string;
  pubkey: string;
  last_seen: number;
  is_connected: boolean;
}

/**
 * Peers list response
 */
export interface PNodePeers {
  peers: PNodePeer[];
  total_count: number;
}

// =============================================================================
// JSON-RPC Types
// =============================================================================

/**
 * JSON-RPC 2.0 request
 */
export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id: number | string;
  method: string;
  params?: unknown[];
}

/**
 * JSON-RPC 2.0 error
 */
export interface JsonRpcError {
  code: number;
  message: string;
  data?: unknown;
}

/**
 * JSON-RPC 2.0 response
 */
export interface JsonRpcResponse<T> {
  jsonrpc: '2.0';
  id: number | string;
  result?: T;
  error?: JsonRpcError;
}

// =============================================================================
// Connection Health Types
// =============================================================================

/**
 * Circuit breaker states
 */
export type CircuitState = 'closed' | 'open' | 'half-open';

/**
 * Connection health status for a single host
 */
export interface HostHealth {
  host: string;
  port: number;
  state: CircuitState;
  consecutiveFailures: number;
  consecutiveSuccesses: number;
  lastSuccess: Date | null;
  lastFailure: Date | null;
  lastError: string | null;
  totalRequests: number;
  successfulRequests: number;
  avgResponseTimeMs: number;
  isHealthy: boolean;
}

/**
 * Connection pool stats
 */
export interface PoolStats {
  totalHosts: number;
  healthyHosts: number;
  unhealthyHosts: number;
  openCircuits: number;
  halfOpenCircuits: number;
  closedCircuits: number;
  avgSuccessRate: number;
  avgResponseTimeMs: number;
}

// =============================================================================
// Geolocation Types
// =============================================================================

/**
 * Geolocation data for an IP address
 */
export interface GeoLocation {
  country: string;
  countryCode: string;
  city: string;
  region: string;
  regionCode: string;
  latitude: number;
  longitude: number;
  isp: string;
  org: string;
  timezone: string;
  postalCode?: string;
}

/**
 * Geographic distribution summary
 */
export interface GeoDistribution {
  country: string;
  countryCode: string;
  count: number;
  percentage: number;
}

// =============================================================================
// Health Scoring Types
// =============================================================================

/**
 * Letter grade for health score
 */
export type HealthGrade = 'A' | 'B' | 'C' | 'D' | 'F';

/**
 * Individual score components
 */
export interface ScoreBreakdown {
  uptime: number;           // 0-100, weight: 40%
  responseTime: number;     // 0-100, weight: 20%
  consistency: number;      // 0-100, weight: 20%
  versionScore: number;     // 0-100, weight: 10%
  networkScore: number;     // 0-100, weight: 10%
}

/**
 * Complete health score for a pNode
 */
export interface HealthScore {
  overall: number;          // 0-100
  grade: HealthGrade;
  breakdown: ScoreBreakdown;
  calculatedAt: Date;
}

// =============================================================================
// Anomaly Detection Types
// =============================================================================

/**
 * Anomaly severity levels
 */
export type AnomalySeverity = 'low' | 'medium' | 'high' | 'critical';

/**
 * Anomaly types
 */
export type AnomalyType = 
  | 'mass_offline'           // Many nodes went offline
  | 'performance_degradation' // Response times increased significantly
  | 'storage_anomaly'        // Unusual storage changes
  | 'version_rollback'       // Node reverted to older version
  | 'network_partition'      // Group of nodes became unreachable
  | 'resource_exhaustion';   // High CPU/memory/disk usage

/**
 * Detected anomaly
 */
export interface Anomaly {
  id: string;
  type: AnomalyType;
  severity: AnomalySeverity;
  affectedNodes: string[];   // pNode IDs
  affectedCount: number;
  description: string;
  metadata: Record<string, unknown>;
  detectedAt: Date;
  resolvedAt: Date | null;
  isActive: boolean;
}

// =============================================================================
// Analytics Types
// =============================================================================

/**
 * Time-series data point
 */
export interface DataPoint {
  timestamp: Date;
  value: number;
}

/**
 * Chart data for visualizations
 */
export interface ChartData {
  label: string;
  data: DataPoint[];
  unit?: string;
}

/**
 * Network overview stats
 */
export interface NetworkOverview {
  totalNodes: number;
  onlineNodes: number;
  offlineNodes: number;
  totalStorage: number;       // GB
  usedStorage: number;        // GB
  avgUptime: number;          // percentage
  avgHealthScore: number;     // 0-100
  topCountries: GeoDistribution[];
  recentAnomalies: Anomaly[];
}

// =============================================================================
// Query Result Types
// =============================================================================

/**
 * Result of querying a pNode
 */
export interface QueryResult<T = PodWithStats[]> {
  success: boolean;
  data?: T;
  error?: string;
  latencyMs: number;
  timestamp: Date;
}

/**
 * Normalized pod stats for database storage
 */
export interface NormalizedPodStats {
  pubkey: string;
  ipAddress: string;
  port: number;
  rpcPort: number;
  version: string;
  isPublic: boolean;
  lastSeenTimestamp: Date;
  storageCommitted: number;
  storageUsed: number;
  storageUsagePercent: number;
  uptimeSeconds: number;
}

// =============================================================================
// Configuration Types
// =============================================================================

/**
 * Circuit breaker configuration
 */
export interface CircuitBreakerConfig {
  failureThreshold: number;      // Number of failures before opening
  successThreshold: number;      // Number of successes to close from half-open
  openDurationMs: number;        // How long to stay open before half-open
  halfOpenMaxAttempts: number;   // Max attempts in half-open state
}

/**
 * Connection pool configuration
 */
export interface ConnectionPoolConfig {
  maxConnectionsPerHost: number;
  healthCheckIntervalMs: number;
  requestTimeoutMs: number;
  retryAttempts: number;
  retryDelayMs: number;
}
