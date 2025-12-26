/**
 * Statistics API functions - v2.0
 */

import { get } from '@/lib/api/client'
import type {
  NetworkStats,
  SnapshotsResponse,
  NetworkSizeResponse,
  StorageTrendResponse,
  VersionTrendResponse,
  NewNodesResponse,
  PeriodQueryParams,
} from '@/types/api'

/**
 * Get current network-wide statistics
 */
export async function getNetworkStats(): Promise<NetworkStats> {
  return get<NetworkStats>('/stats')
}

/**
 * Get list of snapshots
 */
export async function getSnapshots(params?: PeriodQueryParams): Promise<SnapshotsResponse> {
  return get<SnapshotsResponse>('/stats/snapshots', params)
}

/**
 * Get network size (pNode count) over time
 */
export async function getNetworkSize(params?: PeriodQueryParams): Promise<NetworkSizeResponse> {
  return get<NetworkSizeResponse>('/stats/network-size', params)
}

/**
 * Get storage trend over time
 */
export async function getStorageTrend(params?: PeriodQueryParams): Promise<StorageTrendResponse> {
  return get<StorageTrendResponse>('/stats/storage-trend', params)
}

/**
 * Get version trend over time
 */
export async function getVersionTrend(params?: PeriodQueryParams): Promise<VersionTrendResponse> {
  return get<VersionTrendResponse>('/stats/version-trend', params)
}

/**
 * Get new nodes discovered
 */
export async function getNewNodes(params?: PeriodQueryParams): Promise<NewNodesResponse> {
  return get<NewNodesResponse>('/stats/new-nodes', params)
}
