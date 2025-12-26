/**
 * pNodes API - v2.0 Backend API
 * Fetches from the backend API (Vultr VPS)
 */

import { get, post } from './client'
import type {
  PNodesQueryParams,
  RankingQueryParams,
} from '@/types/api'

export interface FormattedPNode {
  rank?: number
  pubkey: string
  address: string | null
  version: string | null
  storage_committed: number | null
  storage_committed_formatted: string
  storage_used: number | null
  storage_used_formatted: string
  storage_usage_percent: number | null
  uptime_seconds: number | null
  uptime_formatted: string
  uptime_days?: number
  is_public: boolean | null
  rpc_port: number | null
  country?: string | null
  city?: string | null
  country_flag?: string | null
  first_observed_at: string
  last_observed_at: string
  observation_count: number
}

export interface PNodesResponse {
  data: FormattedPNode[]
  pagination: {
    total: number
    limit: number
    offset: number
    hasMore: boolean
  }
}

/**
 * Get paginated list of pNodes with search/filter
 */
export async function getPNodes(params?: PNodesQueryParams): Promise<PNodesResponse> {
  return get<PNodesResponse>('/pnodes', params)
}

export interface SearchResponse {
  query: string
  count: number
  results: FormattedPNode[]
}

/**
 * Search pNodes by pubkey (partial match)
 */
export async function searchPNodes(query: string): Promise<SearchResponse> {
  return get<SearchResponse>(`/pnodes/search/${query}`)
}

export interface RankingResponse {
  sort_by: string
  count: number
  ranking: (FormattedPNode & { rank: number })[]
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
export async function getPNode(pubkey: string): Promise<FormattedPNode | null> {
  try {
    return await get<FormattedPNode>(`/pnodes/${pubkey}`)
  } catch {
    return null
  }
}

export interface VersionsResponse {
  total_pnodes: number
  versions: Array<{
    version: string
    count: number
    percentage: number
  }>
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

/**
 * Clear cache (no-op when using backend)
 */
export function clearCache() {
  // No client-side cache to clear when using backend API
}

/**
 * Get health metrics
 */
export async function getHealthMetrics() {
  return get('/pnodes/health')
}

/**
 * Get ranked nodes with scores
 */
export async function getRankedNodes(limit = 50) {
  return get('/pnodes/ranked', { limit })
}

/**
 * Get geographic distribution
 */
export async function getGeographicDistribution() {
  return get('/pnodes/geographic')
}

/**
 * Get badges for a node
 */
export async function getNodeBadges(pubkey: string) {
  return get(`/pnodes/${pubkey}/badges`)
}

/**
 * Get badge leaders
 */
export async function getBadgeLeaders() {
  return get('/pnodes/badges/leaders')
}
