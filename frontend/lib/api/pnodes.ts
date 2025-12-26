/**
 * pNodes API client - v2.0
 */

import { get, post } from './client'
import type {
  PNode,
  PNodesResponse,
  PNodesQueryParams,
  SearchResponse,
  RankingResponse,
  RankingQueryParams,
  PNodeHistoryResponse,
  HistoryQueryParams,
  VersionsResponse,
} from '@/types/api'

/**
 * Get paginated list of pNodes with search/filter
 */
export async function getPNodes(params?: PNodesQueryParams): Promise<PNodesResponse> {
  return get<PNodesResponse>('/pnodes', params)
}

/**
 * Search pNodes by pubkey (partial match)
 */
export async function searchPNodes(query: string): Promise<SearchResponse> {
  return get<SearchResponse>(`/pnodes/search/${encodeURIComponent(query)}`)
}

/**
 * Get pNode ranking by storage committed
 */
export async function getRanking(params?: RankingQueryParams): Promise<RankingResponse> {
  return get<RankingResponse>('/pnodes/ranking', params)
}

/**
 * Get single pNode by pubkey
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
 * Trigger a manual snapshot
 */
export async function triggerSnapshot(): Promise<{ message: string; timestamp: string }> {
  return post<{ message: string; timestamp: string }>('/pnodes/snapshot')
}

/**
 * Get version distribution
 */
export async function getVersions(): Promise<VersionsResponse> {
  return get<VersionsResponse>('/pnodes/stats/versions')
}
