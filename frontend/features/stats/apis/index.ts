/**
 * Statistics API functions
 * Moved to features/stats structure
 */

import { get } from '@/lib/api/client'
import type {
  NetworkStats,
  TrendsData,
  TrendsQueryParams,
  StatsSummary,
  VersionDistribution,
  TopPNodesQueryParams,
  TopPNodesResponse,
} from '@/types/api'

/**
 * Get current network-wide statistics
 */
export async function getNetworkStats(): Promise<NetworkStats> {
  return get<NetworkStats>('/stats/network')
}

/**
 * Get historical trends for the network
 */
export async function getTrends(
  params?: TrendsQueryParams
): Promise<TrendsData> {
  return get<TrendsData>('/stats/trends', params)
}

/**
 * Get aggregated stats for a custom time range
 */
export async function getStatsForPeriod(params: {
  from: string
  to: string
}): Promise<{
  from: string
  to: string
  stats: {
    avgCpu: number
    avgMemory: number
    avgDisk: number
    maxStorage: number
    avgPeers: number
    totalRecords: number
  }
}> {
  return get('/stats/period', params)
}

/**
 * Get recent events across all pNodes
 */
export async function getRecentEvents(params?: {
  limit?: number
}): Promise<{
  events: Array<{
    event: any
    pnode: {
      id: string
      pubkey: string
      ipAddress: string | null
    }
  }>
  count: number
}> {
  return get('/stats/events', params)
}

/**
 * Get version distribution across the network
 */
export async function getVersionDistribution(): Promise<{
  distribution: VersionDistribution[]
  total: number
}> {
  return get('/stats/versions')
}

/**
 * Get top pNodes by a specific metric
 */
export async function getTopPNodes(
  params?: TopPNodesQueryParams
): Promise<TopPNodesResponse> {
  return get<TopPNodesResponse>('/stats/top', params)
}

/**
 * Get comprehensive summary of network stats
 */
export async function getStatsSummary(): Promise<StatsSummary> {
  return get<StatsSummary>('/stats/summary')
}


