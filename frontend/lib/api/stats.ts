/**
 * Stats API - v2.0 Client-Side
 * Computes stats from raw pRPC data
 */

import {
  fetchPods,
  computeNetworkStats,
  type ComputedNetworkStats,
} from '../prpc'

// Cache
let cachedStats: ComputedNetworkStats | null = null
let cacheTime: number = 0
const CACHE_TTL = 30000 // 30 seconds

/**
 * Get current network stats (computed client-side)
 */
export async function getNetworkStats(): Promise<ComputedNetworkStats> {
  const now = Date.now()
  if (cachedStats && now - cacheTime < CACHE_TTL) {
    return cachedStats
  }

  const { pods, sourceNode } = await fetchPods()
  cachedStats = computeNetworkStats(pods, sourceNode)
  cacheTime = now
  return cachedStats
}

/**
 * Clear the stats cache
 */
export function clearStatsCache() {
  cachedStats = null
  cacheTime = 0
}

// Note: Historical data functions are not available in client-side mode
// These return empty/placeholder data

export interface SnapshotsResponse {
  period: string
  count: number
  snapshots: Array<{
    id: string
    taken_at: string
    source_node: string
    pnodes_observed: number
    storage_committed_gb: number
  }>
  note: string
}

export async function getSnapshots(): Promise<SnapshotsResponse> {
  return {
    period: 'N/A',
    count: 0,
    snapshots: [],
    note: 'Historical snapshots not available in client-side mode',
  }
}

export interface NetworkSizeResponse {
  period: string
  data_points: number
  data: Array<{ timestamp: string; pnode_count: number }>
  note: string
}

export async function getNetworkSize(): Promise<NetworkSizeResponse> {
  const stats = await getNetworkStats()
  return {
    period: 'current',
    data_points: 1,
    data: [
      {
        timestamp: stats.fetched_at,
        pnode_count: stats.total_pnodes,
      },
    ],
    note: 'Historical data not available in client-side mode',
  }
}

export interface StorageTrendResponse {
  period: string
  data_points: number
  data: Array<{
    timestamp: string
    storage_committed_gb: number
    storage_used_gb: number
  }>
  note: string
}

export async function getStorageTrend(): Promise<StorageTrendResponse> {
  const stats = await getNetworkStats()
  return {
    period: 'current',
    data_points: 1,
    data: [
      {
        timestamp: stats.fetched_at,
        storage_committed_gb: stats.total_storage_committed / 1e9,
        storage_used_gb: stats.total_storage_used / 1e9,
      },
    ],
    note: 'Historical data not available in client-side mode',
  }
}

export interface VersionTrendResponse {
  period: string
  data_points: number
  data: Array<{
    timestamp: string
    total_pnodes: number
    versions: Record<string, number>
  }>
  note: string
}

export async function getVersionTrend(): Promise<VersionTrendResponse> {
  const stats = await getNetworkStats()
  return {
    period: 'current',
    data_points: 1,
    data: [
      {
        timestamp: stats.fetched_at,
        total_pnodes: stats.total_pnodes,
        versions: stats.versions,
      },
    ],
    note: 'Historical data not available in client-side mode',
  }
}

export interface NewNodesResponse {
  period: string
  total_new: number
  by_day: Array<{ date: string; count: number }>
  recent: Array<{
    pubkey: string
    first_observed_at: string
    storage_committed_gb: number
    version: string | null
  }>
  note: string
}

export async function getNewNodes(): Promise<NewNodesResponse> {
  return {
    period: 'N/A',
    total_new: 0,
    by_day: [],
    recent: [],
    note: 'New node detection not available in client-side mode',
  }
}
