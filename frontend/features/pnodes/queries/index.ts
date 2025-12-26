/**
 * TanStack Query hooks for pNodes - v2.0 Client-Side
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import * as pnodesApi from '../apis'
import type {
  PNodesQueryParams,
  RankingQueryParams,
  HistoryQueryParams,
} from '@/types/api'

// Query keys
export const pnodesKeys = {
  all: ['pnodes'] as const,
  lists: () => [...pnodesKeys.all, 'list'] as const,
  list: (params?: PNodesQueryParams) => [...pnodesKeys.lists(), params] as const,
  search: (query: string) => [...pnodesKeys.all, 'search', query] as const,
  ranking: (params?: RankingQueryParams) => [...pnodesKeys.all, 'ranking', params] as const,
  details: () => [...pnodesKeys.all, 'detail'] as const,
  detail: (pubkey: string) => [...pnodesKeys.details(), pubkey] as const,
  history: (pubkey: string, params?: HistoryQueryParams) =>
    [...pnodesKeys.detail(pubkey), 'history', params] as const,
  versions: () => [...pnodesKeys.all, 'versions'] as const,
}

/**
 * Get all pNodes with filtering and pagination
 */
export function usePNodes(params?: PNodesQueryParams) {
  return useQuery({
    queryKey: pnodesKeys.list(params),
    queryFn: () => pnodesApi.getPNodes(params),
    staleTime: 30000,
  })
}

/**
 * Search pNodes by pubkey
 */
export function useSearchPNodes(query: string, enabled = true) {
  return useQuery({
    queryKey: pnodesKeys.search(query),
    queryFn: () => pnodesApi.searchPNodes(query),
    enabled: enabled && query.length >= 3,
    staleTime: 30000,
  })
}

/**
 * Get pNode ranking
 */
export function useRanking(params?: RankingQueryParams) {
  return useQuery({
    queryKey: pnodesKeys.ranking(params),
    queryFn: () => pnodesApi.getRanking(params),
    staleTime: 60000,
  })
}

/**
 * Get a specific pNode by pubkey
 */
export function usePNode(pubkey: string, enabled = true) {
  return useQuery({
    queryKey: pnodesKeys.detail(pubkey),
    queryFn: () => pnodesApi.getPNode(pubkey),
    enabled: enabled && !!pubkey,
    staleTime: 30000,
  })
}

/**
 * Get observation history for a pNode (not available in client-side mode)
 */
export function usePNodeHistory(
  pubkey: string,
  _params?: HistoryQueryParams,
  enabled = true
) {
  return useQuery({
    queryKey: pnodesKeys.history(pubkey, _params),
    queryFn: () => pnodesApi.getPNodeHistory(),
    enabled: enabled && !!pubkey,
    staleTime: 60000,
  })
}

/**
 * Get version distribution
 */
export function useVersions() {
  return useQuery({
    queryKey: pnodesKeys.versions(),
    queryFn: () => pnodesApi.getVersions(),
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * Trigger a manual refresh (clears cache)
 */
export function useTriggerSnapshot() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => pnodesApi.triggerSnapshot(),
    onSuccess: () => {
      pnodesApi.clearCache()
      queryClient.invalidateQueries({ queryKey: pnodesKeys.all })
    },
  })
}
