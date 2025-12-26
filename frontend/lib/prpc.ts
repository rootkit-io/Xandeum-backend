/**
 * pRPC utility - fetches via Next.js API route
 * The API route runs server-side and proxies to seed nodes
 */

const PRPC_TIMEOUT = 15000

// Raw pNode data from pRPC
export interface RawPNode {
  pubkey: string
  address: string
  version: string
  storage_committed: number
  storage_used: number
  storage_usage_percent: number
  uptime: number
  last_seen_timestamp: number
  is_public: boolean
  rpc_port: number
}

interface ApiResponse {
  pods: RawPNode[]
  source_node: string
  fetched_at: string
  count: number
  error?: string
}

/**
 * Fetch pods via Next.js API route (which proxies to seed nodes)
 */
export async function fetchPods(): Promise<{ pods: RawPNode[]; sourceNode: string }> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), PRPC_TIMEOUT)

  try {
    const response = await fetch('/api/prpc', {
      method: 'GET',
      signal: controller.signal,
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      throw new Error(errorData.error || `HTTP ${response.status}`)
    }

    const data = (await response.json()) as ApiResponse

    if (data.error) {
      throw new Error(data.error)
    }

    console.log(`[pRPC] Got ${data.count} pNodes from ${data.source_node}`)
    return { pods: data.pods, sourceNode: data.source_node }
  } finally {
    clearTimeout(timeout)
  }
}

/**
 * Format bytes to human readable
 */
export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

/**
 * Format uptime seconds to human readable
 */
export function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  if (days > 0) {
    return `${days}d ${hours}h`
  }
  const minutes = Math.floor((seconds % 3600) / 60)
  return `${hours}h ${minutes}m`
}

/**
 * Convert raw pNode to formatted pNode for UI
 */
export interface FormattedPNode {
  pubkey: string
  address: string | null
  version: string | null
  storage_committed: number | null
  storage_committed_formatted: string
  storage_committed_gb: number
  storage_used: number | null
  storage_used_formatted: string
  storage_usage_percent: number | null
  uptime_seconds: number | null
  uptime_formatted: string
  uptime_days: number
  is_public: boolean | null
  rpc_port: number | null
  last_seen_timestamp: number
  // Compatibility with PNode type (not available in client-side mode)
  first_observed_at: string
  last_observed_at: string
  observation_count: number
}

export function formatPNode(raw: RawPNode): FormattedPNode {
  const now = new Date().toISOString()
  return {
    pubkey: raw.pubkey,
    address: raw.address,
    version: raw.version,
    storage_committed: raw.storage_committed,
    storage_committed_formatted: formatBytes(raw.storage_committed),
    storage_committed_gb: raw.storage_committed / 1e9,
    storage_used: raw.storage_used,
    storage_used_formatted: formatBytes(raw.storage_used),
    storage_usage_percent: raw.storage_usage_percent * 100,
    uptime_seconds: raw.uptime,
    uptime_formatted: formatUptime(raw.uptime),
    uptime_days: raw.uptime / 86400,
    is_public: raw.is_public,
    rpc_port: raw.rpc_port,
    last_seen_timestamp: raw.last_seen_timestamp,
    // These fields are not available in client-side mode
    first_observed_at: now,
    last_observed_at: now,
    observation_count: 1,
  }
}

/**
 * Compute network stats from raw pods
 */
export interface ComputedNetworkStats {
  total_pnodes: number
  public_pnodes: number
  private_pnodes: number
  total_storage_committed: number
  total_storage_committed_formatted: string
  total_storage_used: number
  total_storage_used_formatted: string
  average_uptime_seconds: number
  average_uptime_days: number
  versions: Record<string, number>
  source_node: string
  fetched_at: string
}

export function computeNetworkStats(pods: RawPNode[], sourceNode: string): ComputedNetworkStats {
  let totalStorageCommitted = 0
  let totalStorageUsed = 0
  let totalUptime = 0
  let publicCount = 0
  const versions: Record<string, number> = {}

  for (const pod of pods) {
    totalStorageCommitted += pod.storage_committed || 0
    totalStorageUsed += pod.storage_used || 0
    totalUptime += pod.uptime || 0
    if (pod.is_public) publicCount++

    const version = pod.version || 'unknown'
    versions[version] = (versions[version] || 0) + 1
  }

  const avgUptime = pods.length > 0 ? totalUptime / pods.length : 0

  return {
    total_pnodes: pods.length,
    public_pnodes: publicCount,
    private_pnodes: pods.length - publicCount,
    total_storage_committed: totalStorageCommitted,
    total_storage_committed_formatted: formatBytes(totalStorageCommitted),
    total_storage_used: totalStorageUsed,
    total_storage_used_formatted: formatBytes(totalStorageUsed),
    average_uptime_seconds: avgUptime,
    average_uptime_days: avgUptime / 86400,
    versions,
    source_node: sourceNode,
    fetched_at: new Date().toISOString(),
  }
}
