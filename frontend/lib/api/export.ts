/**
 * Export API functions
 */

import { get } from './client'
import type { ExportQueryParams } from '@/types/api'

/**
 * Export all pNodes
 */
export async function exportPNodes(
  params?: ExportQueryParams
): Promise<{
  exportedAt: string
  count: number
  data: any[]
}> {
  return get('/export/pnodes', params)
}

/**
 * Export credits leaderboard
 */
export async function exportLeaderboard(
  params?: ExportQueryParams
): Promise<any> {
  return get('/export/leaderboard', params)
}

/**
 * Export stats for a specific pNode
 */
export async function exportPNodeStats(
  id: string,
  params?: ExportQueryParams
): Promise<any> {
  return get(`/export/pnodes/${id}/stats`, params)
}

/**
 * Export credits history for a pNode
 */
export async function exportPNodeCredits(
  id: string,
  params?: ExportQueryParams
): Promise<any> {
  return get(`/export/pnodes/${id}/credits`, params)
}

/**
 * Export network summary statistics
 */
export async function exportNetworkSummary(
  params?: { format?: 'json' | 'csv' }
): Promise<{
  exportedAt: string
  network: {
    totalPNodes: number
    onlinePNodes: number
    offlinePNodes: number
    totalCredits: number
    averageCredits: number
    averageUptime: number
    uniqueVersions: number
  }
}> {
  return get('/export/network-summary', params)
}

