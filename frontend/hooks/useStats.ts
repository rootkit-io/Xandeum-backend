/**
 * TanStack Query hooks for Statistics - v2.0 Client-Side
 */

import { useQuery } from '@tanstack/react-query'
import * as statsApi from '@/lib/api/stats'
import type { PeriodQueryParams } from '@/types/api'

// Query keys
export const statsKeys = {
  all: ['stats'] as const,
  network: () => [...statsKeys.all, 'network'] as const,
  snapshots: (params?: PeriodQueryParams) => [...statsKeys.all, 'snapshots', params] as const,
  networkSize: (params?: PeriodQueryParams) => [...statsKeys.all, 'network-size', params] as const,
  storageTrend: (params?: PeriodQueryParams) => [...statsKeys.all, 'storage-trend', params] as const,
  versionTrend: (params?: PeriodQueryParams) => [...statsKeys.all, 'version-trend', params] as const,
  newNodes: (params?: PeriodQueryParams) => [...statsKeys.all, 'new-nodes', params] as const,
}

/**
 * Get current network-wide statistics (computed client-side)
 */
export function useNetworkStats() {
  return useQuery({
    queryKey: statsKeys.network(),
    queryFn: () => statsApi.getNetworkStats(),
    staleTime: 30000,
    refetchInterval: 60000,
  })
}

/**
 * Get list of snapshots (not available in client-side mode)
 */
export function useSnapshots(params?: PeriodQueryParams) {
  return useQuery({
    queryKey: statsKeys.snapshots(params),
    queryFn: () => statsApi.getSnapshots(),
    staleTime: 60000,
  })
}

/**
 * Get network size over time (limited in client-side mode)
 */
export function useNetworkSize(params?: PeriodQueryParams) {
  return useQuery({
    queryKey: statsKeys.networkSize(params),
    queryFn: () => statsApi.getNetworkSize(),
    staleTime: 60000,
  })
}

/**
 * Get storage trend over time (limited in client-side mode)
 */
export function useStorageTrend(params?: PeriodQueryParams) {
  return useQuery({
    queryKey: statsKeys.storageTrend(params),
    queryFn: () => statsApi.getStorageTrend(),
    staleTime: 60000,
  })
}

/**
 * Get version trend over time (limited in client-side mode)
 */
export function useVersionTrend(params?: PeriodQueryParams) {
  return useQuery({
    queryKey: statsKeys.versionTrend(params),
    queryFn: () => statsApi.getVersionTrend(),
    staleTime: 60000,
  })
}

/**
 * Get new nodes discovered (not available in client-side mode)
 */
export function useNewNodes(params?: PeriodQueryParams) {
  return useQuery({
    queryKey: statsKeys.newNodes(params),
    queryFn: () => statsApi.getNewNodes(),
    staleTime: 60000,
  })
}
