/**
 * TanStack Query hooks for Analytics
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import * as analyticsApi from '../apis'
import type { ChartQueryParams, AnomaliesQueryParams } from '@/types/api'

// Query keys
export const analyticsKeys = {
  all: ['analytics'] as const,
  uptimeChart: (params?: ChartQueryParams) =>
    [...analyticsKeys.all, 'uptime-chart', params] as const,
  storageChart: (params?: ChartQueryParams) =>
    [...analyticsKeys.all, 'storage-chart', params] as const,
  performanceChart: (params?: ChartQueryParams) =>
    [...analyticsKeys.all, 'performance-chart', params] as const,
  geographic: () => [...analyticsKeys.all, 'geographic'] as const,
  healthDistribution: () => [...analyticsKeys.all, 'health-distribution'] as const,
  anomalies: (params?: AnomaliesQueryParams) =>
    [...analyticsKeys.all, 'anomalies', params] as const,
  connectionHealth: () => [...analyticsKeys.all, 'connection-health'] as const,
  networkOverview: () => [...analyticsKeys.all, 'network-overview'] as const,
}

/**
 * Get uptime chart data
 */
export function useUptimeChart(params?: ChartQueryParams) {
  return useQuery({
    queryKey: analyticsKeys.uptimeChart(params),
    queryFn: () => analyticsApi.getUptimeChart(params),
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchInterval: 5 * 60 * 1000,
  })
}

/**
 * Get storage chart data
 */
export function useStorageChart(params?: ChartQueryParams) {
  return useQuery({
    queryKey: analyticsKeys.storageChart(params),
    queryFn: () => analyticsApi.getStorageChart(params),
    staleTime: 5 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  })
}

/**
 * Get performance chart data
 */
export function usePerformanceChart(params?: ChartQueryParams) {
  return useQuery({
    queryKey: analyticsKeys.performanceChart(params),
    queryFn: () => analyticsApi.getPerformanceChart(params),
    staleTime: 5 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  })
}

/**
 * Get geographic distribution
 */
export function useGeographicDistribution() {
  return useQuery({
    queryKey: analyticsKeys.geographic(),
    queryFn: () => analyticsApi.getGeographicDistribution(),
    staleTime: 30 * 60 * 1000, // 30 minutes
    refetchInterval: 30 * 60 * 1000,
  })
}

/**
 * Get health distribution
 */
export function useHealthDistribution() {
  return useQuery({
    queryKey: analyticsKeys.healthDistribution(),
    queryFn: () => analyticsApi.getHealthDistribution(),
    staleTime: 5 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  })
}

/**
 * Get anomalies
 */
export function useAnomalies(params?: AnomaliesQueryParams) {
  return useQuery({
    queryKey: analyticsKeys.anomalies(params),
    queryFn: () => analyticsApi.getAnomalies(params),
    staleTime: 60 * 1000, // 1 minute
    refetchInterval: 60 * 1000,
  })
}

/**
 * Resolve an anomaly
 */
export function useResolveAnomaly() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => analyticsApi.resolveAnomaly(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: analyticsKeys.anomalies() })
      queryClient.invalidateQueries({ queryKey: analyticsKeys.networkOverview() })
    },
  })
}

/**
 * Get connection health
 */
export function useConnectionHealth() {
  return useQuery({
    queryKey: analyticsKeys.connectionHealth(),
    queryFn: () => analyticsApi.getConnectionHealth(),
    staleTime: 30 * 1000, // 30 seconds
    refetchInterval: 30 * 1000,
  })
}

/**
 * Reset connection health
 */
export function useResetConnectionHealth() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ host, port }: { host?: string; port?: number } = {}) =>
      analyticsApi.resetConnectionHealth(host, port),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: analyticsKeys.connectionHealth() })
    },
  })
}

/**
 * Get network overview
 */
export function useNetworkOverview() {
  return useQuery({
    queryKey: analyticsKeys.networkOverview(),
    queryFn: () => analyticsApi.getNetworkOverview(),
    staleTime: 5 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  })
}

