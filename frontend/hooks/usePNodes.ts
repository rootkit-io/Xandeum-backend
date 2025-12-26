/**
 * TanStack Query hooks for pNodes
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import * as pnodesApi from '@/lib/api/pnodes'
import type {
  PNodesQueryParams,
  PNode,
  PNodeStatsResponse,
  PNodeEventsResponse,
} from '@/types/api'

// Query keys
export const pnodesKeys = {
  all: ['pnodes'] as const,
  lists: () => [...pnodesKeys.all, 'list'] as const,
  list: (params?: PNodesQueryParams) =>
    [...pnodesKeys.lists(), params] as const,
  details: () => [...pnodesKeys.all, 'detail'] as const,
  detail: (id: string) => [...pnodesKeys.details(), id] as const,
  stats: (id: string, params?: any) =>
    [...pnodesKeys.detail(id), 'stats', params] as const,
  events: (id: string, params?: any) =>
    [...pnodesKeys.detail(id), 'events', params] as const,
  versions: () => [...pnodesKeys.all, 'versions'] as const,
  statusDistribution: () => [...pnodesKeys.all, 'status-distribution'] as const,
}

/**
 * Get all pNodes with filtering and pagination
 */
export function usePNodes(params?: PNodesQueryParams) {
  return useQuery({
    queryKey: pnodesKeys.list(params),
    queryFn: () => pnodesApi.getPNodes(params),
    staleTime: 30000, // 30 seconds
  })
}

/**
 * Get a specific pNode by ID
 */
export function usePNode(id: string, enabled = true) {
  return useQuery({
    queryKey: pnodesKeys.detail(id),
    queryFn: () => pnodesApi.getPNode(id),
    enabled: enabled && !!id,
    staleTime: 30000,
  })
}

/**
 * Get historical stats for a pNode
 */
export function usePNodeStats(
  id: string,
  params?: { from?: string; to?: string; limit?: number },
  enabled = true
) {
  return useQuery({
    queryKey: pnodesKeys.stats(id, params),
    queryFn: () => pnodesApi.getPNodeStats(id, params),
    enabled: enabled && !!id,
    staleTime: 30000,
  })
}

/**
 * Get events for a pNode
 */
export function usePNodeEvents(
  id: string,
  params?: { limit?: number },
  enabled = true
) {
  return useQuery({
    queryKey: pnodesKeys.events(id, params),
    queryFn: () => pnodesApi.getPNodeEvents(id, params),
    enabled: enabled && !!id,
    staleTime: 30000,
  })
}

/**
 * Get unique pNode versions
 */
export function usePNodeVersions() {
  return useQuery({
    queryKey: pnodesKeys.versions(),
    queryFn: () => pnodesApi.getPNodeVersions(),
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

/**
 * Get pNode status distribution
 */
export function usePNodeStatusDistribution() {
  return useQuery({
    queryKey: pnodesKeys.statusDistribution(),
    queryFn: () => pnodesApi.getPNodeStatusDistribution(),
    staleTime: 30000,
  })
}

/**
 * Trigger pNode discovery
 */
export function useDiscoverPNodes() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => pnodesApi.discoverPNodes(),
    onSuccess: () => {
      // Invalidate pNodes list to refetch
      queryClient.invalidateQueries({ queryKey: pnodesKeys.lists() })
      queryClient.invalidateQueries({ queryKey: pnodesKeys.statusDistribution() })
    },
  })
}

/**
 * Manually poll a specific pNode
 */
export function usePollPNode() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => pnodesApi.pollPNode(id),
    onSuccess: (_, id) => {
      // Invalidate this pNode's data
      queryClient.invalidateQueries({ queryKey: pnodesKeys.detail(id) })
    },
  })
}

