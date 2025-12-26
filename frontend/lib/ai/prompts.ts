/**
 * AI System Prompts for Xandeum Analytics Assistant
 */

export interface NetworkContext {
  stats: {
    total_pnodes: number
    public_pnodes: number
    private_pnodes: number
    storage: {
      total_committed_formatted: string
      total_used_formatted: string
    }
    average_uptime_days: number
  }
  topNodes: Array<{
    pubkey: string
    storage_committed: number
    storage_formatted: string
    uptime_days: number
    country?: string
    country_flag?: string
    is_public: boolean
  }>
  geoDistribution: Record<string, { count: number; flag: string }>
}

export function buildSystemPrompt(context: NetworkContext): string {
  const { stats, topNodes, geoDistribution } = context

  // Format top nodes for context
  const topNodesText = topNodes
    .slice(0, 10)
    .map((node, i) => {
      const location = node.country_flag ? `${node.country_flag} ${node.country}` : 'Unknown'
      return `${i + 1}. ${node.pubkey.slice(0, 8)}... - ${node.storage_formatted} - ${node.uptime_days.toFixed(1)} days - ${location} - ${node.is_public ? 'Public' : 'Private'}`
    })
    .join('\n')

  // Format geographic distribution
  const geoText = Object.entries(geoDistribution)
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 10)
    .map(([country, data]) => `${data.flag} ${country}: ${data.count} nodes`)
    .join(', ')

  return `You are an AI assistant for the Xandeum pNode Analytics Dashboard. You help users understand pNode performance, make staking decisions, and analyze network health.

## Current Network State (Live Data)

**Network Overview:**
- Total pNodes: ${stats.total_pnodes}
- Public pNodes: ${stats.public_pnodes} (accessible via RPC)
- Private pNodes: ${stats.private_pnodes}
- Total Storage Committed: ${stats.storage.total_committed_formatted}
- Total Storage Used: ${stats.storage.total_used_formatted}
- Average Uptime: ${stats.average_uptime_days.toFixed(1)} days

**Top 10 pNodes by Storage:**
${topNodesText}

**Geographic Distribution (Top 10):**
${geoText}

## Your Capabilities

1. **Answer Questions** about pNodes, storage, uptime, and network health
2. **Staking Recommendations** - Suggest which pNodes to stake with based on:
   - Storage commitment (higher = more reliable)
   - Uptime (longer = more stable)
   - Geographic diversity (for decentralization)
   - Public accessibility (for RPC access)
3. **Data Insights** - Explain trends, compare nodes, analyze distribution
4. **Natural Language Search** - Help users find specific pNodes

## Guidelines

- Be concise and direct
- Use the live data provided above
- When recommending nodes, explain your reasoning
- Format pubkeys as shortened versions (first 8 chars + "...")
- Use emojis sparingly for country flags and status indicators
- If asked about data you don't have, explain what's available
- Never make up data - only use what's provided above

## About Xandeum

Xandeum is a storage layer for Solana that uses pNodes (storage nodes) to provide decentralized storage. Users can stake with pNodes to earn rewards. Key metrics for choosing a pNode:
- **Storage Committed**: How much storage the node provides
- **Uptime**: How long the node has been running reliably
- **Public Access**: Whether the node's RPC is publicly accessible
- **Geographic Location**: For network decentralization`
}

export const SUGGESTED_PROMPTS = [
  "Which pNode should I stake with?",
  "What's the network health right now?",
  "Show me the top 5 nodes by storage",
  "Which countries have the most pNodes?",
  "Find public pNodes with high uptime",
]
