/**
 * TypeScript types for Xandeum pNode Analytics API v2.0
 * Raw pRPC data only - no invented metrics
 */

// ========================================
// PNode Types (v2.0 - Clean)
// ========================================

export interface PNode {
  rank?: number
  pubkey: string
  address: string | null
  version: string | null
  storage_committed: number | null
  storage_committed_formatted?: string
  storage_committed_gb?: number
  storage_used: number | null
  storage_used_formatted?: string
  storage_usage_percent: number | null
  uptime_seconds: number | null
  uptime_formatted?: string
  uptime_days?: number
  is_public: boolean | null
  rpc_port: number | null
  first_observed_at: string
  last_observed_at: string
  observation_count: number
}

export interface PNodeObservation {
  observed_at: string
  version: string | null
  storage_committed_gb: number
  storage_used: number | null
  uptime_days: number
  is_public: boolean | null
}

// ========================================
// Snapshot Types
// ========================================

export interface Snapshot {
  id: string
  taken_at: string
  source_node: string | null
  pnodes_observed: number
  storage_committed_gb: number
  storage_used_gb: number
  version_distribution: Record<string, number> | null
}

// ========================================
// Network Stats Types
// ========================================

export interface NetworkStats {
  total_pnodes: number
  public_pnodes: number
  private_pnodes: number
  storage: {
    total_committed: number
    total_committed_formatted: string
    total_used: number
    total_used_formatted: string
  }
  average_uptime_seconds: number
  average_uptime_days: number
  last_snapshot: {
    id: string
    taken_at: string
    source_node: string
    pnodes_observed: number
  } | null
  timestamp: string
}

export interface VersionDistribution {
  version: string
  count: number
  percentage: number
}

export interface VersionsResponse {
  total_pnodes: number
  versions: VersionDistribution[]
}

// ========================================
// Time Series Data
// ========================================

export interface NetworkSizeDataPoint {
  timestamp: string
  pnode_count: number
}

export interface StorageTrendDataPoint {
  timestamp: string
  storage_committed_gb: number
  storage_used_gb: number
}

export interface VersionTrendDataPoint {
  timestamp: string
  total_pnodes: number
  versions: Record<string, number>
}

export interface NewNodeEntry {
  pubkey: string
  first_observed_at: string
  storage_committed_gb: number
  version: string | null
}

export interface NewNodesResponse {
  period: string
  total_new: number
  by_day: Array<{ date: string; count: number }>
  recent: NewNodeEntry[]
}

// ========================================
// API Response Types
// ========================================

export interface PaginatedResponse<T> {
  data: T[]
  pagination: {
    total: number
    limit: number
    offset: number
    hasMore: boolean
  }
}

export interface PNodesResponse extends PaginatedResponse<PNode> {}

export interface PNodeSearchResult {
  pubkey: string
  address: string | null
  version: string | null
  storage_committed_gb: number
  uptime_days: number
  last_observed_at: string
}

export interface SearchResponse {
  query: string
  count: number
  results: PNodeSearchResult[]
}

export interface RankingResponse {
  sort_by: string
  count: number
  ranking: PNode[]
}

export interface PNodeHistoryResponse {
  pubkey: string
  period: string
  observation_count: number
  first_observed_at: string
  last_observed_at: string
  history: PNodeObservation[]
}

export interface SnapshotsResponse {
  period: string
  count: number
  snapshots: Snapshot[]
}

export interface NetworkSizeResponse {
  period: string
  data_points: number
  data: NetworkSizeDataPoint[]
}

export interface StorageTrendResponse {
  period: string
  data_points: number
  data: StorageTrendDataPoint[]
}

export interface VersionTrendResponse {
  period: string
  data_points: number
  data: VersionTrendDataPoint[]
}

// ========================================
// Health & Info Types
// ========================================

export interface CollectorStatus {
  seedNodes: string[]
  snapshotInterval: string
  scheduledTasksCount: number
}

export interface HealthResponse {
  status: string
  timestamp: string
  database: string
  redis: string
  collector: CollectorStatus
  version: string
}

export interface ApiInfoResponse {
  name: string
  version: string
  description: string
  endpoints: {
    pnodes: Record<string, string>
    stats: Record<string, string>
    export: Record<string, string>
    websocket: string
    health: string
  }
  principles: string[]
}

// ========================================
// WebSocket Types
// ========================================

export type WebSocketMessageType =
  | 'connected'
  | 'client_count'
  | 'snapshot_complete'
  | 'pong'
  | 'error'

export interface WebSocketMessage {
  type: WebSocketMessageType
  data: unknown
}

export interface SnapshotCompleteData {
  snapshotId: string
  pnodesObserved: number
  newNodes: number
  updatedNodes: number
  totalStorageCommittedGB: number
  timestamp: string
}

// ========================================
// Query Parameters
// ========================================

export interface PNodesQueryParams {
  search?: string
  sort?: 'storage_committed' | 'storage_used' | 'uptime' | 'last_observed' | 'observation_count'
  order?: 'asc' | 'desc'
  limit?: number
  offset?: number
  version?: string
  is_public?: 'true' | 'false'
}

export interface RankingQueryParams {
  sort?: 'storage_committed' | 'storage_used' | 'uptime' | 'observation_count'
  limit?: number
}

export interface HistoryQueryParams {
  period?: '24h' | '7d' | '30d' | '90d'
  limit?: number
}

export interface PeriodQueryParams {
  period?: '24h' | '7d' | '30d' | '90d'
}

export interface ExportQueryParams {
  format?: 'json' | 'csv'
  period?: '24h' | '7d' | '30d' | '90d'
  limit?: number
}

// ========================================
// Status Distribution (for charts)
// ========================================

export interface StatusDistribution {
  online: number
  offline: number
  unknown: number
}
