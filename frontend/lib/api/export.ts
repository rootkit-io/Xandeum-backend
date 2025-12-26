/**
 * Export API client - v2.0
 */

import { env } from '../env'
import type { ExportQueryParams } from '@/types/api'

const API_BASE = `${env.apiUrl}${env.apiPrefix}`

/**
 * Get export URL for pNodes
 */
export function getExportPNodesUrl(params?: ExportQueryParams): string {
  const searchParams = new URLSearchParams()
  if (params?.format) searchParams.append('format', params.format)
  if (params?.limit) searchParams.append('limit', String(params.limit))
  const query = searchParams.toString()
  return `${API_BASE}/export/pnodes${query ? `?${query}` : ''}`
}

/**
 * Get export URL for ranking
 */
export function getExportRankingUrl(params?: ExportQueryParams): string {
  const searchParams = new URLSearchParams()
  if (params?.format) searchParams.append('format', params.format)
  if (params?.limit) searchParams.append('limit', String(params.limit))
  const query = searchParams.toString()
  return `${API_BASE}/export/ranking${query ? `?${query}` : ''}`
}

/**
 * Get export URL for snapshots
 */
export function getExportSnapshotsUrl(params?: ExportQueryParams): string {
  const searchParams = new URLSearchParams()
  if (params?.format) searchParams.append('format', params.format)
  if (params?.period) searchParams.append('period', params.period)
  const query = searchParams.toString()
  return `${API_BASE}/export/snapshots${query ? `?${query}` : ''}`
}

/**
 * Get export URL for pNode history
 */
export function getExportPNodeHistoryUrl(pubkey: string, params?: ExportQueryParams): string {
  const searchParams = new URLSearchParams()
  if (params?.format) searchParams.append('format', params.format)
  if (params?.period) searchParams.append('period', params.period)
  const query = searchParams.toString()
  return `${API_BASE}/export/pnodes/${encodeURIComponent(pubkey)}/history${query ? `?${query}` : ''}`
}
