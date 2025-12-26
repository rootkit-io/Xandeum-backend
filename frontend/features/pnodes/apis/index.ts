/**
 * pNodes API functions
 * Moved to features/pnodes structure
 */

import { get, post } from '@/lib/api/client'
import type {
  PNode,
  PNodesQueryParams,
  PNodesResponse,
  PNodeStatsResponse,
  PNodeEventsResponse,
} from '@/types/api'

/**
 * Get all pNodes with filtering and pagination
 */
export async function getPNodes(
  params?: PNodesQueryParams
): Promise<PNodesResponse> {
  return get<PNodesResponse>('/pnodes', params)
}

/**
 * Get unique pNode versions
 */
export async function getPNodeVersions(): Promise<{ versions: string[] }> {
  return get<{ versions: string[] }>('/pnodes/versions')
}

/**
 * Get pNode status distribution
 */
export async function getPNodeStatusDistribution(): Promise<{
  distribution: {
    online: number
    offline: number
    unknown: number
  }
}> {
  return get('/pnodes/status-distribution')
}

/**
 * Get a specific pNode by ID
 */
export async function getPNode(id: string): Promise<PNode> {
  return get<PNode>(`/pnodes/${id}`)
}

/**
 * Get historical stats for a pNode
 */
export async function getPNodeStats(
  id: string,
  params?: { from?: string; to?: string; limit?: number }
): Promise<PNodeStatsResponse> {
  return get<PNodeStatsResponse>(`/pnodes/${id}/stats`, params)
}

/**
 * Get events for a pNode
 */
export async function getPNodeEvents(
  id: string,
  params?: { limit?: number }
): Promise<PNodeEventsResponse> {
  return get<PNodeEventsResponse>(`/pnodes/${id}/events`, params)
}

/**
 * Trigger pNode discovery
 */
export async function discoverPNodes(): Promise<{
  message: string
  discovered: number
  updated: number
}> {
  return post('/pnodes/discover')
}

/**
 * Manually poll a specific pNode
 */
export async function pollPNode(id: string): Promise<{
  message: string
  success: boolean
}> {
  return post(`/pnodes/${id}/poll`)
}


