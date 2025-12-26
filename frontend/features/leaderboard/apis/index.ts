/**
 * Leaderboard API functions
 * Moved to features/leaderboard structure
 */

import { get, post } from '@/lib/api/client'
import type {
  LeaderboardResponse,
  LeaderboardQueryParams,
  LeaderboardStats,
  LeaderboardEntry,
  CreditsHistory,
} from '@/types/api'

/**
 * Get credits leaderboard with pagination
 */
export async function getLeaderboard(
  params?: LeaderboardQueryParams
): Promise<LeaderboardResponse> {
  // Backend returns { leaderboard: [...] }, but frontend expects { data: [...] }
  const response = await get<{
    leaderboard: LeaderboardEntry[]
    total: number
    limit: number
    offset: number
    hasMore: boolean
  }>('/leaderboard', params)
  
  // Transform API response to match expected structure
  return {
    data: response.leaderboard || [],
    total: response.total || 0,
    limit: response.limit || 50,
    offset: response.offset || 0,
    hasMore: response.hasMore || false,
  }
}

/**
 * Get network credits statistics
 */
export async function getLeaderboardStats(): Promise<LeaderboardStats> {
  return get<LeaderboardStats>('/leaderboard/stats')
}

/**
 * Get top gainers and losers
 */
export async function getMovers(params?: {
  limit?: number
}): Promise<{
  gainers: Array<{
    pubkey: string
    creditsChange: number
    currentCredits: number
  }>
  losers: Array<{
    pubkey: string
    creditsChange: number
    currentCredits: number
  }>
}> {
  return get('/leaderboard/movers', params)
}

/**
 * Get credits history for a pNode
 */
export async function getCreditsHistory(
  id: string,
  params?: {
    from?: string
    to?: string
    limit?: number
  }
): Promise<{
  pnodeId: string
  pubkey: string
  currentCredits: number
  currentRank: number
  history: CreditsHistory[]
  count: number
}> {
  return get(`/leaderboard/${id}/history`, params)
}

/**
 * Manually trigger credits sync
 */
export async function syncCredits(): Promise<{
  message: string
  updated: number
  new: number
}> {
  return post('/leaderboard/sync')
}

/**
 * Get pNodes sorted by uptime percentage
 */
export async function getUptimeLeaderboard(params?: {
  limit?: number
  offset?: number
}): Promise<{
  leaderboard: Array<{
    rank: number
    id: string
    pubkey: string
    uptimePercentage: number
    totalChecks: number
    successfulChecks: number
    status: string
    lastSeenAt: string
  }>
  total: number
}> {
  return get('/leaderboard/uptime', params)
}


