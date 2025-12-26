/**
 * Statistics API functions - v2.0 Backend API
 */

export {
  getNetworkStats,
  getSnapshots,
  getNetworkSize,
  getStorageTrend,
  getVersionTrend,
  getNewNodes,
  type NetworkStats,
  type SnapshotsResponse,
  type NetworkSizeResponse,
  type StorageTrendResponse,
  type VersionTrendResponse,
  type NewNodesResponse,
} from '@/lib/api/stats'

// No-op cache clear for backend mode
export function clearStatsCache() {
  // No client-side cache when using backend API
}
