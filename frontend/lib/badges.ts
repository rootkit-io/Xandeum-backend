/**
 * Badge system for pNodes - client-side compatible
 */

import type { RawPNode, FormattedPNode } from './prpc'

export type BadgeType =
  | 'stable_champion'
  | 'latest_version'
  | 'geographic_pioneer'
  | 'uptime_hero'
  | 'storage_leader'

export interface Badge {
  type: BadgeType
  name: string
  description: string
  icon: string
  color: string
}

export const BADGE_DEFINITIONS: Record<BadgeType, Omit<Badge, 'type'>> = {
  stable_champion: {
    name: 'Stable Champion',
    description: 'Maintained top 10 ranking for 7+ consecutive days',
    icon: '🏆',
    color: 'text-yellow-400 bg-yellow-400/10 border-yellow-400/30',
  },
  latest_version: {
    name: 'Latest Version',
    description: 'Running the most recent pNode software version (0.8.0)',
    icon: '⚡',
    color: 'text-blue-400 bg-blue-400/10 border-blue-400/30',
  },
  geographic_pioneer: {
    name: 'Geographic Pioneer',
    description: 'Unique IP range, expanding network diversity',
    icon: '🌍',
    color: 'text-green-400 bg-green-400/10 border-green-400/30',
  },
  uptime_hero: {
    name: 'Uptime Hero',
    description: '7+ days continuous uptime',
    icon: '💪',
    color: 'text-purple-400 bg-purple-400/10 border-purple-400/30',
  },
  storage_leader: {
    name: 'Storage Leader',
    description: 'Top 10 by storage committed',
    icon: '💾',
    color: 'text-cyan-400 bg-cyan-400/10 border-cyan-400/30',
  },
}

const LATEST_VERSION = '0.8.0'
const UPTIME_HERO_SECONDS = 7 * 24 * 60 * 60 // 7 days

/**
 * Calculate badges for a single node
 */
export function calculateNodeBadges(
  node: RawPNode | FormattedPNode,
  allNodes: (RawPNode | FormattedPNode)[]
): BadgeType[] {
  const badges: BadgeType[] = []

  const version = 'version' in node ? node.version : null
  const uptime = 'uptime' in node ? (node as RawPNode).uptime : (node as FormattedPNode).uptime_seconds
  const pubkey = node.pubkey
  const address = node.address

  // Latest Version badge
  if (version === LATEST_VERSION) {
    badges.push('latest_version')
  }

  // Uptime Hero badge - 7+ days uptime
  if (uptime && uptime >= UPTIME_HERO_SECONDS) {
    badges.push('uptime_hero')
  }

  // Storage Leader badge - top 10 by storage
  const getStorage = (n: RawPNode | FormattedPNode) => 
    'storage_committed' in n ? (n.storage_committed || 0) : 0

  const sortedByStorage = [...allNodes]
    .filter((n) => getStorage(n) > 0)
    .sort((a, b) => getStorage(b) - getStorage(a))

  const storageRank = sortedByStorage.findIndex((n) => n.pubkey === pubkey)
  if (storageRank >= 0 && storageRank < 10) {
    badges.push('storage_leader')
  }

  // Geographic Pioneer - unique IP prefix (first 2 octets)
  if (address) {
    const prefix = address.split('.').slice(0, 2).join('.')
    const nodesWithPrefix = allNodes.filter(
      (n) => n.address?.split('.').slice(0, 2).join('.') === prefix
    )
    if (nodesWithPrefix.length === 1) {
      badges.push('geographic_pioneer')
    }
  }

  return badges
}

/**
 * Get badge details by type
 */
export function getBadgeDetails(type: BadgeType): Badge {
  return {
    type,
    ...BADGE_DEFINITIONS[type],
  }
}

/**
 * Get all badges for a node as full Badge objects
 */
export function getNodeBadges(
  node: RawPNode | FormattedPNode,
  allNodes: (RawPNode | FormattedPNode)[]
): Badge[] {
  const earnedTypes = calculateNodeBadges(node, allNodes)
  return earnedTypes.map(getBadgeDetails)
}

/**
 * Get score badge color
 */
export function getScoreBadgeColor(score: number): string {
  if (score >= 80) return 'text-green-400 bg-green-400/10 border-green-400/20'
  if (score >= 60) return 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20'
  if (score >= 40) return 'text-orange-400 bg-orange-400/10 border-orange-400/20'
  return 'text-red-400 bg-red-400/10 border-red-400/20'
}

/**
 * Get rank badge color
 */
export function getRankBadgeColor(rank: number): string {
  if (rank === 1) return 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20' // Gold
  if (rank === 2) return 'text-gray-300 bg-gray-300/10 border-gray-300/20' // Silver
  if (rank === 3) return 'text-orange-400 bg-orange-400/10 border-orange-400/20' // Bronze
  if (rank <= 10) return 'text-blue-400 bg-blue-400/10 border-blue-400/20' // Top 10
  return 'text-muted-foreground bg-muted/10 border-border'
}
