/**
 * TypeScript types for Xandeum pNode Analytics API
 * Based on backend-docs.md
 */

// PNode Types
export type PNodeStatus = 'online' | 'offline' | 'unknown'

export interface PNode {
  id: string
  pubkey: string
  ipAddress: string | null
  port: number | null
  version: string | null
  status: PNodeStatus
  credits: number | null
  creditsRank: number | null
  creditsUpdatedAt: string | null
  uptimePercentage: number | null
  totalChecks: number | null
  successfulChecks: number | null
  firstSeenAt: string
  lastSeenAt: string
  metadata: Record<string, unknown> | null
  createdAt: string
  updatedAt: string
}

export interface PNodeStats {
  id: string
  pnodeId: string
  cpuUsage: number | null
  memoryUsage: number | null
  diskUsage: number | null
  totalStorage: number | null
  usedStorage: number | null
  filesCount: number | null
  bytesReceived: number | null
  bytesSent: number | null
  peersCount: number | null
  uptimeSeconds: number | null
  requestsHandled: number | null
  rawStats: Record<string, unknown> | null
  recordedAt: string
}

export type PNodeEventType =
  | 'online'
  | 'offline'
  | 'version_change'
  | 'threshold_exceeded'
  | 'discovered'

export interface PNodeEvent {
  id: string
  pnodeId: string
  eventType: PNodeEventType
  previousValue: string | null
  newValue: string | null
  description: string | null
  metadata: Record<string, unknown> | null
  occurredAt: string
}

// Alert Types
export type AlertMetricType =
  | 'cpu_usage'
  | 'memory_usage'
  | 'disk_usage'
  | 'peers_count'
  | 'status'

export type AlertCondition = 'gt' | 'lt' | 'eq' | 'neq'

export interface Alert {
  id: string
  name: string
  description: string | null
  metricType: AlertMetricType
  condition: AlertCondition
  threshold: number | null
  thresholdText: string | null
  pnodeId: string | null
  isActive: boolean
  lastTriggeredAt: string | null
  triggerCount: number
  createdAt: string
  updatedAt: string
}

export interface AlertNotification {
  id: string
  alertId: string
  pnodeId: string
  currentValue: string
  message: string
  isRead: boolean
  triggeredAt: string
  pnode?: {
    id: string
    pubkey: string
    ipAddress: string | null
  }
}

// Leaderboard Types
export interface LeaderboardEntry {
  id: string
  pubkey: string
  credits: number
  rank: number
  creditsChange: number | null
  uptimePercentage: number | null
  status: PNodeStatus
  version: string | null
}

export interface LeaderboardStats {
  totalCredits: number
  totalPods: number
  averageCredits: number
  medianCredits: number
  topPodCredits: number
  lastUpdated: string
}

export interface CreditsHistory {
  id: string
  pnodeId: string
  credits: number
  previousCredits: number | null
  creditsChange: number | null
  rank: number | null
  recordedAt: string
}

// Statistics Types
export interface NetworkStats {
  totalPNodes: number
  onlinePNodes: number
  offlinePNodes: number
  unknownPNodes: number
  totalStorage: number
  usedStorage: number
  averageCpuUsage: number
  averageMemoryUsage: number
  averagePeersCount: number
  totalFilesCount: number
  lastUpdated: string
}

export interface TrendDataPoint {
  timestamp: string
  value: number
}

export interface TrendsData {
  pnodeCount: TrendDataPoint[]
  onlineCount: TrendDataPoint[]
  storageUsage: TrendDataPoint[]
  avgCpuUsage: TrendDataPoint[]
  avgMemoryUsage: TrendDataPoint[]
  period: '24h' | '7d' | '30d'
}

export interface VersionDistribution {
  version: string
  count: number
}

export interface StatsSummary {
  network: NetworkStats
  versions: VersionDistribution[]
  recentEvents: Array<{
    type: string
    pnodePubkey: string
    occurredAt: string
  }>
}

// API Response Types
export interface PaginatedResponse<T> {
  data: T[]
  total: number
  limit: number
  offset: number
  hasMore: boolean
}

export interface PNodesResponse extends PaginatedResponse<PNode> {}

export interface PNodeStatsResponse {
  pnodeId: string
  stats: PNodeStats[]
  count: number
}

export interface PNodeEventsResponse {
  pnodeId: string
  events: PNodeEvent[]
  count: number
}

export interface AlertsResponse {
  alerts: Alert[]
  count: number
}

export interface AlertNotificationsResponse {
  notifications: AlertNotification[]
  count: number
  unreadCount: number
}

export interface LeaderboardResponse extends PaginatedResponse<LeaderboardEntry> {}

export interface TopPNodesResponse {
  metric: string
  pnodes: Array<{
    id: string
    pubkey: string
    ip_address: string | null
    version: string | null
    status: PNodeStatus
    metric_value: number
  }>
  count: number
}

// Health & Info Types
export interface HealthResponse {
  status: string
  timestamp: string
  database: string
  redis: string
  version: string
}

export interface ApiInfoResponse {
  name: string
  version: string
  description: string
  endpoints: Record<string, string>
}

// WebSocket Types
export type WebSocketMessageType =
  | 'connected'
  | 'client_count'
  | 'alert_triggered'
  | 'pong'
  | 'error'

export interface WebSocketMessage {
  type: WebSocketMessageType
  data: any
}

export interface AlertTriggeredData {
  alertId: string
  pnodeId: string
  pnodePubkey: string
  message: string
  currentValue: string
  triggeredAt: string
}

// Request Types
export interface CreateAlertRequest {
  name: string
  description?: string | null
  metricType: AlertMetricType
  condition: AlertCondition
  threshold?: number | null
  thresholdText?: string | null
  pnodeId?: string | null
}

export interface UpdateAlertRequest {
  name?: string
  description?: string | null
  metricType?: AlertMetricType
  condition?: AlertCondition
  threshold?: number | null
  thresholdText?: string | null
  isActive?: boolean
}

export interface MarkNotificationsReadRequest {
  notificationIds: string[]
}

// Query Parameters
export interface PNodesQueryParams {
  status?: PNodeStatus
  search?: string
  version?: string
  limit?: number
  offset?: number
}

export interface StatsQueryParams {
  from?: string
  to?: string
  limit?: number
}

export interface TrendsQueryParams {
  period?: '24h' | '7d' | '30d'
}

export interface TopPNodesQueryParams {
  metric?: 'storage' | 'uptime' | 'peers' | 'requests'
  limit?: number
}

export interface LeaderboardQueryParams {
  limit?: number
  offset?: number
}

export interface ExportQueryParams {
  format?: 'json' | 'csv'
  limit?: number
  from?: string
  to?: string
}

// ========================================
// Analytics Types
// ========================================

// Chart periods and intervals
export type ChartPeriod = '1h' | '24h' | '7d' | '30d'
export type ChartInterval = '15m' | '1h' | '1d'

// Health grades
export type HealthGrade = 'A' | 'B' | 'C' | 'D' | 'F'

// Anomaly types
export type AnomalyType =
  | 'mass_offline'
  | 'performance_degradation'
  | 'storage_anomaly'
  | 'version_rollback'

// Anomaly severity
export type AnomalySeverity = 'low' | 'medium' | 'high' | 'critical'

// Circuit breaker state
export type CircuitState = 'closed' | 'open' | 'half-open'

// Uptime Chart
export interface UptimeDataPoint {
  timestamp: string
  avg_uptime_hours: number
  node_count: number
}

export interface UptimeChartResponse {
  period: ChartPeriod
  interval: ChartInterval
  dataPoints: UptimeDataPoint[]
}

// Storage Chart
export interface StorageDataPoint {
  timestamp: string
  total_storage_tb: number
  used_storage_tb: number
  avg_usage_percent: number
}

export interface StorageChartResponse {
  period: ChartPeriod
  interval: ChartInterval
  dataPoints: StorageDataPoint[]
}

// Performance Chart
export interface PerformanceDataPoint {
  timestamp: string
  avg_cpu: number
  avg_memory: number
  avg_disk: number
  node_count: number
}

export interface PerformanceChartResponse {
  period: ChartPeriod
  interval: ChartInterval
  dataPoints: PerformanceDataPoint[]
}

// Geographic Distribution
export interface GeoNode {
  id: string
  ipAddress: string | null
  country: string | null
  city: string | null
  latitude: number | null
  longitude: number | null
  status: PNodeStatus
}

export interface CountryDistribution {
  country: string
  countryCode: string
  count: number
  percentage: number
}

export interface GeographicResponse {
  distribution: CountryDistribution[]
  nodes: GeoNode[]
  totalNodes: number
  countriesCount: number
}

// Health Distribution
export interface HealthRange {
  range: string
  count: number
}

export interface HealthDistributionResponse {
  gradeA: number
  gradeB: number
  gradeC: number
  gradeD: number
  gradeF: number
  avgScore: number
  ranges: HealthRange[]
}

// Anomalies
export interface Anomaly {
  id: string
  type: AnomalyType
  severity: AnomalySeverity
  affectedNodes: string[]
  affectedCount: number
  description: string
  metadata: Record<string, unknown>
  detectedAt: string
  resolvedAt: string | null
  isActive: boolean
}

export interface AnomalyStats {
  total: number
  active: number
  byType: Record<AnomalyType, number>
  bySeverity: Record<AnomalySeverity, number>
}

export interface AnomaliesResponse {
  anomalies: Anomaly[]
  stats: AnomalyStats
}

// Connection Health
export interface HostHealth {
  host: string
  port: number
  state: CircuitState
  consecutiveFailures: number
  consecutiveSuccesses: number
  lastSuccess: string | null
  lastFailure: string | null
  lastError: string | null
  totalRequests: number
  successfulRequests: number
  avgResponseTimeMs: number
  isHealthy: boolean
}

export interface PoolStats {
  totalHosts: number
  healthyHosts: number
  unhealthyHosts: number
  openCircuits: number
  halfOpenCircuits: number
  closedCircuits: number
  avgSuccessRate: number
  avgResponseTimeMs: number
}

export interface CircuitStats {
  total: number
  healthy: number
  unhealthy: number
  open: number
  halfOpen: number
  closed: number
}

export interface ConnectionHealthResponse {
  pool: PoolStats
  circuitBreakers: CircuitStats
  hosts: HostHealth[]
}

// Network Overview
export interface NetworkOverview {
  nodes: {
    online: number
    offline: number
    unknown: number
    total: number
  }
  storage: {
    totalGB: number
    usedGB: number
    usagePercent: number
  }
  health: {
    avgScore: number
    avgUptime: number
  }
  topCountries: Array<{ country: string; count: number }>
  recentAnomalies: Anomaly[]
  connectionHealth: {
    pool: Pick<PoolStats, 'totalHosts' | 'healthyHosts' | 'avgSuccessRate'>
    circuits: Pick<CircuitStats, 'open' | 'halfOpen' | 'closed'>
  }
  lastUpdated: string
}

// Analytics Query Params
export interface ChartQueryParams {
  period?: ChartPeriod
  interval?: ChartInterval
}

export interface AnomaliesQueryParams {
  limit?: number
  active_only?: boolean
}

