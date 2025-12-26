/**
 * Leaderboard API functions - v2.0 Backend API
 */

import { getRanking as getRankingFromPnodes } from '@/lib/api/pnodes'
import { getNetworkStats as getStatsFromStats, type NetworkStats } from '@/lib/api/stats'
import type { RankingQueryParams } from '@/types/api'

export { type RankingResponse } from '@/lib/api/pnodes'
export type { NetworkStats }

/**
 * Get storage ranking (leaderboard)
 */
export async function getRanking(params?: RankingQueryParams) {
  return getRankingFromPnodes(params)
}

/**
 * Get network stats for overview
 */
export async function getNetworkStats() {
  return getStatsFromStats()
}
