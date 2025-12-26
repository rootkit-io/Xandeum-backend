/**
 * pNodes API functions - v2.0
 */

import { get, post } from '@/lib/api/client'
import type {
  PNode,
  PNodesQueryParams,
  PNodesResponse,
  SearchResponse,
  RankingResponse,
  RankingQueryParams,
  PNodeHistoryResponse,
  HistoryQueryParams,
  VersionsResponse,
} from '@/types/api'

/**
 * Get all pNodes with filtering and pagination
 */
export async function getPNodes(params?: PNodesQueryParams): Promise<PNodesResponse> {
  return get<PNodesResponse>('/pnodes', params)
}

/**
 * Search pNodes by pubkey
 */
export async function searchPNodes(query: string): Promise<SearchResponse> {
  return get<SearchResponse>(`/pnodes/search/${encodeURIComponent(query)}`)
}

/**
 * Get pNode ranking by storage
 */
export async function getRanking(params?: RankingQueryParams): Promise<RankingResponse> {
  return get<RankingResponse>('/pnodes/ranking', params)
}

/**
 * Get a specific pNode by pubkey
 */
export async function getPNode(pubkey: string): Promise<PNode> {
  return get<PNode>(`/pnodes/${encodeURIComponent(pubkey)}`)
}

/**
 * Get observation history for a pNode
 */
export async function getPNodeHistory(
  pubkey: string,
  params?: HistoryQueryParams
): Promise<PNodeHistoryResponse> {
  return get<PNodeHistoryResponse>(`/pnodes/${encodeURIComponent(pubkey)}/history`, params)
}

/**
 * Get version distribution
 */
export async function getVersions(): Promise<VersionsResponse> {
  return get<VersionsResponse>('/pnodes/stats/versions')
}

/**
 * Trigger a manual snapshot
 */
export async function triggerSnapshot(): Promise<{ message: string; timestamp: string }> {
  return post<{ message: string; timestamp: string }>('/pnodes/snapshot')
}
