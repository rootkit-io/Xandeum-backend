/**
 * Next.js API route that proxies pRPC requests to seed nodes
 * This runs server-side, avoiding CORS issues
 */

import { NextResponse } from 'next/server'

const SEED_NODES = [
  '192.190.136.36',
  '173.212.207.32',
  '45.151.122.71',
  '152.53.142.52',
]

const PRPC_PORT = 6000
const PRPC_TIMEOUT = 15000

interface RawPNode {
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

interface PRPCResponse {
  jsonrpc: string
  id: number
  result?: {
    pods: RawPNode[]
    total_count?: number
  }
  error?: {
    code: number
    message: string
  }
}

async function fetchPodsFromSeed(seedIp: string): Promise<RawPNode[]> {
  const url = `http://${seedIp}:${PRPC_PORT}/rpc`

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), PRPC_TIMEOUT)

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'get-pods-with-stats',
        params: [],
      }),
      signal: controller.signal,
    })

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }

    const data = (await response.json()) as PRPCResponse

    if (data.error) {
      throw new Error(data.error.message)
    }

    return data.result?.pods ?? []
  } finally {
    clearTimeout(timeout)
  }
}

async function fetchPodsWithFailover(): Promise<{ pods: RawPNode[]; sourceNode: string } | null> {
  for (const seedIp of SEED_NODES) {
    try {
      console.log(`[API/pRPC] Trying seed node ${seedIp}...`)
      const pods = await fetchPodsFromSeed(seedIp)
      console.log(`[API/pRPC] Got ${pods.length} pNodes from ${seedIp}`)
      return { pods, sourceNode: seedIp }
    } catch (error) {
      console.warn(`[API/pRPC] Seed ${seedIp} failed:`, error instanceof Error ? error.message : error)
    }
  }
  return null
}

export async function GET() {
  try {
    const result = await fetchPodsWithFailover()

    if (!result) {
      return NextResponse.json(
        { error: 'All seed nodes failed' },
        { status: 503 }
      )
    }

    return NextResponse.json({
      pods: result.pods,
      source_node: result.sourceNode,
      fetched_at: new Date().toISOString(),
      count: result.pods.length,
    })
  } catch (error) {
    console.error('[API/pRPC] Error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}

// Use Node.js runtime (edge blocks port 6000)
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
