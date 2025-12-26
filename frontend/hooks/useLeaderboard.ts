/**
 * TanStack Query hooks for Leaderboard - v2.0
 * Now based on storage ranking
 */

import { useQuery } from '@tanstack/react-query'
import * as leaderboardApi from '@/features/leaderboard/apis'
import type { RankingQueryParams } from '@/types/api'

// Query keys
export const leaderboardKeys = {
  all: ['leaderboard'] as const,
  ranking: (params?: RankingQueryParams) => [...leaderboardKeys.all, 'ranking', params] as const,
  stats: () => [...leaderboardKeys.all, 'stats'] as const,
}

/**
 * Get storage ranking
 */
export function useStorageRanking(params?: RankingQueryParams) {
  return useQuery({
    queryKey: leaderboardKeys.ranking(params),
    queryFn: () => leaderboardApi.getRanking(params),
    staleTime: 60000,
    refetchInterval: 60000,
  })
}

/**
 * Get network stats for leaderboard overview
 */
export function useLeaderboardStats() {
  return useQuery({
    queryKey: leaderboardKeys.stats(),
    queryFn: () => leaderboardApi.getNetworkStats(),
    staleTime: 30000,
  })
}
