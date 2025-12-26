/**
 * pNodes API - v2.0 Client-Side
 * Fetches directly from seed nodes via pRPC
 */

import {
  fetchPods,
  formatPNode,
  type RawPNode,
  type FormattedPNode,
} from '../prpc'
import type {
  PNodesQueryParams,
  RankingQueryParams,
} from '@/types/api'

// Cache the fetched data to avoid repeated calls
let cachedPods: RawPNode[] | null = null
let cachedSourceNode: string | null = null
let cacheTime: number = 0
const CACHE_TTL = 30000 // 30 seconds

/**
 * Get raw pods with caching
 */
async function getRawPods(): Promise<{ pods: RawPNode[]; sourceNode: string }> {
  const now = Date.now()
  if (cachedPods && cachedSourceNode && now - cacheTime < CACHE_TTL) {
    return { pods: cachedPods, sourceNode: cachedSourceNode }
  }

  const result = await fetchPods()
  cachedPods = result.pods
  cachedSourceNode = result.sourceNode
  cacheTime = now
  return result
}

/**
 * Clear the cache (useful after manual refresh)
 */
export function clearCache() {
  cachedPods = null
  cachedSourceNode = null
  cacheTime = 0
}

export interface PNodesResponse {
  data: FormattedPNode[]
  pagination: {
    total: number
    limit: number
    offset: number
    hasMore: boolean
  }
  source_node: string
}

/**
 * Get paginated list of pNodes with search/filter
 */
export async function getPNodes(params?: PNodesQueryParams): Promise<PNodesResponse> {
  const { pods, sourceNode } = await getRawPods()

  let filtered = [...pods]

  // Filter by search (pubkey)
  if (params?.search) {
    const search = params.search.toLowerCase()
    filtered = filtered.filter((p) =>
      p.pubkey.toLowerCase().includes(search) ||
      p.address.toLowerCase().includes(search)
    )
  }

  // Filter by version
  if (params?.version) {
    filtered = filtered.filter((p) => p.version === params.version)
  }

  // Filter by is_public
  if (params?.is_public !== undefined) {
    const isPublic = params.is_public === 'true'
    filtered = filtered.filter((p) => p.is_public === isPublic)
  }

  // Sort
  const sortKey = params?.sort || 'storage_committed'
  const order = params?.order || 'desc'

  filtered.sort((a, b) => {
    let aVal: number, bVal: number
    switch (sortKey) {
      case 'storage_committed':
        aVal = a.storage_committed
        bVal = b.storage_committed
        break
      case 'storage_used':
        aVal = a.storage_used
        bVal = b.storage_used
        break
      case 'uptime':
        aVal = a.uptime
        bVal = b.uptime
        break
      default:
        aVal = a.storage_committed
        bVal = b.storage_committed
    }
    return order === 'desc' ? bVal - aVal : aVal - bVal
  })

  // Pagination
  const limit = params?.limit || 50
  const offset = params?.offset || 0
  const paginated = filtered.slice(offset, offset + limit)

  return {
    data: paginated.map(formatPNode),
    pagination: {
      total: filtered.length,
      limit,
      offset,
      hasMore: offset + limit < filtered.length,
    },
    source_node: sourceNode,
  }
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
  const { pods } = await getRawPods()

  const lowerQuery = query.toLowerCase()
  const results = pods
    .filter((p) => p.pubkey.toLowerCase().includes(lowerQuery))
    .slice(0, 20)
    .map(formatPNode)

  return {
    query,
    count: results.length,
    results,
  }
}

export interface RankingResponse {
  sort_by: string
  count: number
  ranking: (FormattedPNode & { rank: number })[]
  source_node: string
}

/**
 * Get pNode ranking by storage committed
 */
export async function getRanking(params?: RankingQueryParams): Promise<RankingResponse> {
  const { pods, sourceNode } = await getRawPods()

  const sortKey = params?.sort || 'storage_committed'
  const limit = params?.limit || 100

  const sorted = [...pods].sort((a, b) => {
    switch (sortKey) {
      case 'storage_committed':
        return b.storage_committed - a.storage_committed
      case 'storage_used':
        return b.storage_used - a.storage_used
      case 'uptime':
        return b.uptime - a.uptime
      default:
        return b.storage_committed - a.storage_committed
    }
  })

  const top = sorted.slice(0, limit)

  return {
    sort_by: sortKey,
    count: top.length,
    ranking: top.map((p, i) => ({
      ...formatPNode(p),
      rank: i + 1,
    })),
    source_node: sourceNode,
  }
}

/**
 * Get single pNode by pubkey
 */
export async function getPNode(pubkey: string): Promise<FormattedPNode | null> {
  const { pods } = await getRawPods()

  const pod = pods.find((p) => p.pubkey === pubkey)
  return pod ? formatPNode(pod) : null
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
  const { pods } = await getRawPods()

  const versionCounts: Record<string, number> = {}
  for (const pod of pods) {
    const version = pod.version || 'unknown'
    versionCounts[version] = (versionCounts[version] || 0) + 1
  }

  const versions = Object.entries(versionCounts)
    .map(([version, count]) => ({
      version,
      count,
      percentage: (count / pods.length) * 100,
    }))
    .sort((a, b) => b.count - a.count)

  return {
    total_pnodes: pods.length,
    versions,
  }
}

/**
 * Trigger a manual refresh (clears cache)
 */
export async function triggerSnapshot(): Promise<{ message: string; timestamp: string }> {
  clearCache()
  await getRawPods() // Re-fetch
  return {
    message: 'Data refreshed from seed node',
    timestamp: new Date().toISOString(),
  }
}
