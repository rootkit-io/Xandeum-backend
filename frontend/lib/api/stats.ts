/**
 * Statistics API - v2.0 Backend API
 * Fetches from the backend API (Vultr VPS)
 */

import { get } from './client'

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

/**
 * Get current network statistics
 */
export async function getNetworkStats(): Promise<NetworkStats> {
  return get<NetworkStats>('/stats')
}

export interface SnapshotsResponse {
  period: string
  count: number
  snapshots: Array<{
    id: string
    taken_at: string
    source_node: string
    pnodes_observed: number
    storage_committed_gb: number
    storage_used_gb: number
    version_distribution: Record<string, number>
  }>
}

/**
 * Get snapshot history
 */
export async function getSnapshots(period = '7d'): Promise<SnapshotsResponse> {
  return get<SnapshotsResponse>('/stats/snapshots', { period })
}

export interface NetworkSizeResponse {
  period: string
  data_points: number
  data: Array<{
    timestamp: string
    pnode_count: number
  }>
}

/**
 * Get network size over time
 */
export async function getNetworkSize(period = '7d'): Promise<NetworkSizeResponse> {
  return get<NetworkSizeResponse>('/stats/network-size', { period })
}

export interface StorageTrendResponse {
  period: string
  data_points: number
  data: Array<{
    timestamp: string
    storage_committed_gb: number
    storage_used_gb: number
  }>
}

/**
 * Get storage trend over time
 */
export async function getStorageTrend(period = '7d'): Promise<StorageTrendResponse> {
  return get<StorageTrendResponse>('/stats/storage-trend', { period })
}

export interface VersionTrendResponse {
  period: string
  data_points: number
  data: Array<{
    timestamp: string
    total_pnodes: number
    versions: Record<string, number>
  }>
}

/**
 * Get version distribution over time
 */
export async function getVersionTrend(period = '7d'): Promise<VersionTrendResponse> {
  return get<VersionTrendResponse>('/stats/version-trend', { period })
}

export interface NewNodesResponse {
  period: string
  total_new: number
  by_day: Array<{
    date: string
    count: number
  }>
  recent: Array<{
    pubkey: string
    first_observed_at: string
    storage_committed_gb: number
    version: string
  }>
}

/**
 * Get new nodes over time
 */
export async function getNewNodes(period = '7d'): Promise<NewNodesResponse> {
  return get<NewNodesResponse>('/stats/new-nodes', { period })
}
