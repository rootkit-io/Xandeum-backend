/**
 * Statistics API functions - v2.0 Client-Side
 * Uses client-side pRPC instead of backend
 */

export {
  getNetworkStats,
  getSnapshots,
  getNetworkSize,
  getStorageTrend,
  getVersionTrend,
  getNewNodes,
  clearStatsCache,
  type SnapshotsResponse,
  type NetworkSizeResponse,
  type StorageTrendResponse,
  type VersionTrendResponse,
  type NewNodesResponse,
} from '@/lib/api/stats'

export type { ComputedNetworkStats } from '@/lib/prpc'
