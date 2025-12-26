/**
 * TanStack Query hooks for Leaderboard - v2.0
 * Now based on storage_committed ranking
 */

import { useQuery } from '@tanstack/react-query'
import * as leaderboardApi from '../apis'
import type { RankingQueryParams } from '@/types/api'

// Query keys
export const leaderboardKeys = {
  all: ['leaderboard'] as const,
  ranking: (params?: RankingQueryParams) => [...leaderboardKeys.all, 'ranking', params] as const,
  stats: () => [...leaderboardKeys.all, 'stats'] as const,
}

/**
 * Get storage ranking (leaderboard)
 */
export function useRanking(params?: RankingQueryParams) {
  return useQuery({
    queryKey: leaderboardKeys.ranking(params),
    queryFn: () => leaderboardApi.getRanking(params),
    staleTime: 60000,
    refetchInterval: 60000,
  })
}

/**
 * Get network stats for overview
 */
export function useNetworkStats() {
  return useQuery({
    queryKey: leaderboardKeys.stats(),
    queryFn: () => leaderboardApi.getNetworkStats(),
    staleTime: 30000,
  })
}
