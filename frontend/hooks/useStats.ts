/**
 * TanStack Query hooks for Statistics
 */

import { useQuery } from '@tanstack/react-query'
import * as statsApi from '@/lib/api/stats'
import type { TrendsQueryParams, TopPNodesQueryParams } from '@/types/api'

// Query keys
export const statsKeys = {
  all: ['stats'] as const,
  network: () => [...statsKeys.all, 'network'] as const,
  trends: (params?: TrendsQueryParams) =>
    [...statsKeys.all, 'trends', params] as const,
  period: (params: { from: string; to: string }) =>
    [...statsKeys.all, 'period', params] as const,
  events: (params?: { limit?: number }) =>
    [...statsKeys.all, 'events', params] as const,
  versions: () => [...statsKeys.all, 'versions'] as const,
  top: (params?: TopPNodesQueryParams) =>
    [...statsKeys.all, 'top', params] as const,
  summary: () => [...statsKeys.all, 'summary'] as const,
}

/**
 * Get current network-wide statistics
 */
export function useNetworkStats() {
  return useQuery({
    queryKey: statsKeys.network(),
    queryFn: () => statsApi.getNetworkStats(),
    staleTime: 30000, // 30 seconds
    refetchInterval: 30000, // Auto-refetch every 30 seconds
  })
}

/**
 * Get historical trends for the network
 */
export function useTrends(params?: TrendsQueryParams) {
  return useQuery({
    queryKey: statsKeys.trends(params),
    queryFn: () => statsApi.getTrends(params),
    staleTime: 60000, // 1 minute
  })
}

/**
 * Get aggregated stats for a custom time range
 */
export function useStatsForPeriod(params: { from: string; to: string }) {
  return useQuery({
    queryKey: statsKeys.period(params),
    queryFn: () => statsApi.getStatsForPeriod(params),
    enabled: !!params.from && !!params.to,
    staleTime: 60000,
  })
}

/**
 * Get recent events across all pNodes
 */
export function useRecentEvents(params?: { limit?: number }) {
  return useQuery({
    queryKey: statsKeys.events(params),
    queryFn: () => statsApi.getRecentEvents(params),
    staleTime: 30000,
  })
}

/**
 * Get version distribution across the network
 */
export function useVersionDistribution() {
  return useQuery({
    queryKey: statsKeys.versions(),
    queryFn: () => statsApi.getVersionDistribution(),
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

/**
 * Get top pNodes by a specific metric
 */
export function useTopPNodes(params?: TopPNodesQueryParams) {
  return useQuery({
    queryKey: statsKeys.top(params),
    queryFn: () => statsApi.getTopPNodes(params),
    staleTime: 30000,
  })
}

/**
 * Get comprehensive summary of network stats
 */
export function useStatsSummary() {
  return useQuery({
    queryKey: statsKeys.summary(),
    queryFn: () => statsApi.getStatsSummary(),
    staleTime: 30000,
  })
}

