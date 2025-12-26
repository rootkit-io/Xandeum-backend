/**
 * Leaderboard API functions - v2.0
 * Now based on storage_committed ranking
 */

import { get } from '@/lib/api/client'
import type {
  RankingResponse,
  RankingQueryParams,
  NetworkStats,
} from '@/types/api'

/**
 * Get storage ranking (leaderboard)
 */
export async function getRanking(params?: RankingQueryParams): Promise<RankingResponse> {
  return get<RankingResponse>('/pnodes/ranking', params)
}

/**
 * Get network stats for overview
 */
export async function getNetworkStats(): Promise<NetworkStats> {
  return get<NetworkStats>('/stats')
}
