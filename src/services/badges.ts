import type { PNode } from '../db/schema.js';

export type BadgeType =
  | 'stable_champion'
  | 'latest_version'
  | 'geographic_pioneer'
  | 'uptime_hero'
  | 'storage_leader';

export interface Badge {
  type: BadgeType;
  name: string;
  description: string;
  icon: string;
}

export const BADGE_DEFINITIONS: Record<BadgeType, Omit<Badge, 'type'>> = {
  stable_champion: {
    name: 'Stable Champion',
    description: 'Maintained top 10 ranking for 7+ consecutive days',
    icon: '🏆',
  },
  latest_version: {
    name: 'Latest Version',
    description: 'Running the most recent pNode software version (0.8.0)',
    icon: '⚡',
  },
  geographic_pioneer: {
    name: 'Geographic Pioneer',
    description: 'Only pNode in this country, expanding network reach',
    icon: '🌍',
  },
  uptime_hero: {
    name: 'Uptime Hero',
    description: '7+ days continuous uptime',
    icon: '💪',
  },
  storage_leader: {
    name: 'Storage Leader',
    description: 'Top 10 by storage committed',
    icon: '💾',
  },
};

const LATEST_VERSION = '0.8.0';
const UPTIME_HERO_SECONDS = 7 * 24 * 60 * 60; // 7 days

/**
 * Determine which badges a node should earn based on current data
 */
export function calculateEarnedBadges(
  node: PNode,
  allNodes: PNode[],
  historicalRanks?: { rank: number; date: Date }[]
): BadgeType[] {
  const badges: BadgeType[] = [];

  // Latest Version badge
  if (node.version === LATEST_VERSION) {
    badges.push('latest_version');
  }

  // Geographic Pioneer badge - only node in country
  if (node.country) {
    const nodesInCountry = allNodes.filter(n => n.country === node.country);
    if (nodesInCountry.length === 1) {
      badges.push('geographic_pioneer');
    }
  }

  // Uptime Hero badge - 7+ days uptime
  if (node.uptimeSeconds && node.uptimeSeconds >= UPTIME_HERO_SECONDS) {
    badges.push('uptime_hero');
  }

  // Storage Leader badge - top 10 by storage
  const sortedByStorage = [...allNodes]
    .filter(n => n.storageCommitted && n.storageCommitted > 0)
    .sort((a, b) => (b.storageCommitted || 0) - (a.storageCommitted || 0));
  
  const storageRank = sortedByStorage.findIndex(n => n.pubkey === node.pubkey);
  if (storageRank >= 0 && storageRank < 10) {
    badges.push('storage_leader');
  }

  // Stable Champion badge (requires 7 days historical data in top 10)
  if (historicalRanks && historicalRanks.length >= 7) {
    const allTop10 = historicalRanks.every(h => h.rank <= 10);
    if (allTop10) {
      badges.push('stable_champion');
    }
  }

  return badges;
}

/**
 * Get badge details by type
 */
export function getBadgeDetails(type: BadgeType): Badge {
  return {
    type,
    ...BADGE_DEFINITIONS[type],
  };
}

/**
 * Get all badges for a node
 */
export function getNodeBadges(
  node: PNode,
  allNodes: PNode[],
  historicalRanks?: { rank: number; date: Date }[]
): Badge[] {
  const earnedTypes = calculateEarnedBadges(node, allNodes, historicalRanks);
  return earnedTypes.map(getBadgeDetails);
}
