/**
 * Analytics API functions
 */

import { get, post } from '@/lib/api/client'
import type {
  UptimeChartResponse,
  StorageChartResponse,
  PerformanceChartResponse,
  GeographicResponse,
  HealthDistributionResponse,
  AnomaliesResponse,
  ConnectionHealthResponse,
  NetworkOverview,
  ChartQueryParams,
  AnomaliesQueryParams,
} from '@/types/api'

/**
 * Get uptime chart data
 */
export async function getUptimeChart(
  params?: ChartQueryParams
): Promise<UptimeChartResponse> {
  return get<UptimeChartResponse>('/analytics/chart/uptime', params)
}

/**
 * Get storage chart data
 */
export async function getStorageChart(
  params?: ChartQueryParams
): Promise<StorageChartResponse> {
  return get<StorageChartResponse>('/analytics/chart/storage', params)
}

/**
 * Get performance chart data
 */
export async function getPerformanceChart(
  params?: ChartQueryParams
): Promise<PerformanceChartResponse> {
  return get<PerformanceChartResponse>('/analytics/chart/performance', params)
}

/**
 * Get geographic distribution
 */
export async function getGeographicDistribution(): Promise<GeographicResponse> {
  return get<GeographicResponse>('/analytics/geographic')
}

/**
 * Get health score distribution
 */
export async function getHealthDistribution(): Promise<HealthDistributionResponse> {
  return get<HealthDistributionResponse>('/analytics/health-distribution')
}

/**
 * Get anomalies
 */
export async function getAnomalies(
  params?: AnomaliesQueryParams
): Promise<AnomaliesResponse> {
  return get<AnomaliesResponse>('/analytics/anomalies', params)
}

/**
 * Resolve an anomaly
 */
export async function resolveAnomaly(
  id: string
): Promise<{ success: boolean; id: string }> {
  return post<{ success: boolean; id: string }>(`/analytics/anomalies/${id}/resolve`)
}

/**
 * Get connection health
 */
export async function getConnectionHealth(): Promise<ConnectionHealthResponse> {
  return get<ConnectionHealthResponse>('/analytics/connection-health')
}

/**
 * Reset connection health
 */
export async function resetConnectionHealth(
  host?: string,
  port?: number
): Promise<{ success: boolean; message: string }> {
  return post<{ success: boolean; message: string }>(
    '/analytics/connection-health/reset',
    host ? { host, port } : undefined
  )
}

/**
 * Get network overview
 */
export async function getNetworkOverview(): Promise<NetworkOverview> {
  return get<NetworkOverview>('/analytics/network-overview')
}

