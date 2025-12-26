/**
 * TanStack Query hooks for Leaderboard
 * Moved to features/leaderboard structure
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import * as leaderboardApi from '../apis'
import type { LeaderboardQueryParams } from '@/types/api'

// Query keys
export const leaderboardKeys = {
  all: ['leaderboard'] as const,
  lists: () => [...leaderboardKeys.all, 'list'] as const,
  list: (params?: LeaderboardQueryParams) =>
    [...leaderboardKeys.lists(), params] as const,
  stats: () => [...leaderboardKeys.all, 'stats'] as const,
  movers: (params?: { limit?: number }) =>
    [...leaderboardKeys.all, 'movers', params] as const,
  history: (id: string, params?: any) =>
    [...leaderboardKeys.all, 'history', id, params] as const,
  uptime: (params?: { limit?: number; offset?: number }) =>
    [...leaderboardKeys.all, 'uptime', params] as const,
}

/**
 * Get credits leaderboard with pagination
 */
export function useLeaderboard(params?: LeaderboardQueryParams) {
  return useQuery({
    queryKey: leaderboardKeys.list(params),
    queryFn: () => leaderboardApi.getLeaderboard(params),
    staleTime: 30000,
    refetchInterval: 60000, // Auto-refetch every minute (credits change frequently)
  })
}

/**
 * Get network credits statistics
 */
export function useLeaderboardStats() {
  return useQuery({
    queryKey: leaderboardKeys.stats(),
    queryFn: () => leaderboardApi.getLeaderboardStats(),
    staleTime: 30000,
    refetchInterval: 60000,
  })
}

/**
 * Get top gainers and losers
 */
export function useMovers(params?: { limit?: number }) {
  return useQuery({
    queryKey: leaderboardKeys.movers(params),
    queryFn: () => leaderboardApi.getMovers(params),
    staleTime: 30000,
  })
}

/**
 * Get credits history for a pNode
 */
export function useCreditsHistory(
  id: string,
  params?: { from?: string; to?: string; limit?: number },
  enabled = true
) {
  return useQuery({
    queryKey: leaderboardKeys.history(id, params),
    queryFn: () => leaderboardApi.getCreditsHistory(id, params),
    enabled: enabled && !!id,
    staleTime: 60000,
  })
}

/**
 * Get pNodes sorted by uptime percentage
 */
export function useUptimeLeaderboard(params?: {
  limit?: number
  offset?: number
}) {
  return useQuery({
    queryKey: leaderboardKeys.uptime(params),
    queryFn: () => leaderboardApi.getUptimeLeaderboard(params),
    staleTime: 30000,
  })
}

/**
 * Manually trigger credits sync
 */
export function useSyncCredits() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => leaderboardApi.syncCredits(),
    onSuccess: () => {
      // Invalidate all leaderboard queries
      queryClient.invalidateQueries({ queryKey: leaderboardKeys.all })
    },
  })
}


