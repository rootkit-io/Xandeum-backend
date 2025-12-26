/**
 * pNodes API functions - v2.0 Client-Side
 * Uses client-side pRPC instead of backend
 */

export {
  getPNodes,
  searchPNodes,
  getRanking,
  getPNode,
  getVersions,
  triggerSnapshot,
  clearCache,
  type PNodesResponse,
  type SearchResponse,
  type RankingResponse,
  type VersionsResponse,
} from '@/lib/api/pnodes'

// Note: History is not available in client-side mode
export async function getPNodeHistory(): Promise<{
  pubkey: string
  period: string
  observation_count: number
  history: never[]
  note: string
}> {
  return {
    pubkey: '',
    period: 'N/A',
    observation_count: 0,
    history: [],
    note: 'History not available in client-side mode',
  }
}
