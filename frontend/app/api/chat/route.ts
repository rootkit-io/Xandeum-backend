import { createGroq } from '@ai-sdk/groq'
import { streamText } from 'ai'
import { buildSystemPrompt, type NetworkContext } from '@/lib/ai/prompts'

// Initialize Groq client
const groq = createGroq({
  apiKey: process.env.GROQ_API_KEY,
})

// Backend API URL
const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'

// Fetch network context from backend
async function fetchNetworkContext(): Promise<NetworkContext> {
  try {
    // Fetch stats and ranking in parallel
    const [statsRes, rankingRes] = await Promise.all([
      fetch(`${BACKEND_URL}/api/stats`, { next: { revalidate: 60 } }),
      fetch(`${BACKEND_URL}/api/pnodes/ranking?sort=storage_committed&limit=20`, { next: { revalidate: 60 } }),
    ])

    if (!statsRes.ok || !rankingRes.ok) {
      throw new Error('Failed to fetch data from backend')
    }

    const stats = await statsRes.json()
    const ranking = await rankingRes.json()

    // Build geographic distribution from ranking data
    const geoDistribution: Record<string, { count: number; flag: string }> = {}
    for (const node of ranking.ranking || []) {
      if (node.country) {
        if (!geoDistribution[node.country]) {
          geoDistribution[node.country] = { count: 0, flag: node.country_flag || '🌍' }
        }
        geoDistribution[node.country].count++
      }
    }

    // Format top nodes
    const topNodes = (ranking.ranking || []).map((node: any) => ({
      pubkey: node.pubkey,
      storage_committed: node.storage_committed || 0,
      storage_formatted: formatStorage(node.storage_committed),
      uptime_days: node.uptime_days || 0,
      country: node.country,
      country_flag: node.country_flag,
      is_public: node.is_public || false,
    }))

    return {
      stats: {
        total_pnodes: stats.total_pnodes || 0,
        public_pnodes: stats.public_pnodes || 0,
        private_pnodes: stats.private_pnodes || 0,
        storage: {
          total_committed_formatted: stats.storage?.total_committed_formatted || '0 B',
          total_used_formatted: stats.storage?.total_used_formatted || '0 B',
        },
        average_uptime_days: stats.average_uptime_days || 0,
      },
      topNodes,
      geoDistribution,
    }
  } catch (error) {
    console.error('Error fetching network context:', error)
    // Return minimal context if fetch fails
    return {
      stats: {
        total_pnodes: 0,
        public_pnodes: 0,
        private_pnodes: 0,
        storage: { total_committed_formatted: 'N/A', total_used_formatted: 'N/A' },
        average_uptime_days: 0,
      },
      topNodes: [],
      geoDistribution: {},
    }
  }
}

function formatStorage(bytes: number | null): string {
  if (!bytes) return '0 GB'
  const gb = bytes / 1e9
  if (gb >= 1000) return `${(gb / 1000).toFixed(2)} TB`
  return `${gb.toFixed(0)} GB`
}

export async function POST(req: Request) {
  try {
    const { messages } = await req.json()

    if (!process.env.GROQ_API_KEY) {
      return new Response(
        JSON.stringify({ error: 'GROQ_API_KEY not configured' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      )
    }

    // Fetch live network context
    const context = await fetchNetworkContext()

    // Build system prompt with context
    const systemPrompt = buildSystemPrompt(context)

    // Stream response from Groq
    const result = await streamText({
      model: groq('llama-3.3-70b-versatile'),
      system: systemPrompt,
      messages,
      maxTokens: 1024,
      temperature: 0.7,
    })

    // Return streaming response
    return result.toDataStreamResponse()
  } catch (error) {
    console.error('Chat API error:', error)
    return new Response(
      JSON.stringify({ error: 'Failed to process chat request' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
}
