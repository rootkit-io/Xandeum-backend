import type { PNode } from '../db/schema.js';

export interface RankedNode extends PNode {
  rank: number;
  score: number;
  versionScore: number;
  geoScore: number;
  stabilityScore: number;
  storageScore: number;
}

const LATEST_VERSION = '0.8.0';

/**
 * Calculate node ranking score based on available metrics
 * Score range: 0-100
 * 
 * - Version Score: 40 pts (latest=40, 0.8.x=30, 0.7.x=20, else=10)
 * - Geographic Diversity: 30 pts (rarer country = more points)
 * - Stability Score: 30 pts (longer uptime = more points)
 */
export function calculateNodeRanking(nodes: PNode[]): RankedNode[] {
  // Count nodes per country for geographic diversity scoring
  const countryCount = new Map<string, number>();
  nodes.forEach(node => {
    const country = node.country || 'Unknown';
    countryCount.set(country, (countryCount.get(country) || 0) + 1);
  });
  
  const rankedNodes: RankedNode[] = nodes.map(node => {
    // Version Score (40 points)
    let versionScore = 10;
    if (node.version === LATEST_VERSION) {
      versionScore = 40;
    } else if (node.version?.startsWith('0.8')) {
      versionScore = 30;
    } else if (node.version?.startsWith('0.7')) {
      versionScore = 20;
    }
    
    // Geographic Diversity Score (30 points)
    // Nodes in underrepresented countries score higher
    const country = node.country || 'Unknown';
    const nodesInCountry = countryCount.get(country) || 1;
    const geoScore = Math.round(30 * (1 - (nodesInCountry / nodes.length)));
    
    // Stability Score (30 points) based on uptime
    // >7 days = 30pts, 3-7 days = 20pts, 1-3 days = 15pts, <1 day = 10pts
    const uptimeDays = (node.uptimeSeconds || 0) / 86400;
    let stabilityScore = 10;
    if (uptimeDays > 7) {
      stabilityScore = 30;
    } else if (uptimeDays > 3) {
      stabilityScore = 20;
    } else if (uptimeDays > 1) {
      stabilityScore = 15;
    }
    
    // Storage bonus (0-10 points for top storage nodes)
    const sortedByStorage = [...nodes]
      .filter(n => n.storageCommitted && n.storageCommitted > 0)
      .sort((a, b) => (b.storageCommitted || 0) - (a.storageCommitted || 0));
    
    const storageRank = sortedByStorage.findIndex(n => n.pubkey === node.pubkey);
    let storageScore = 0;
    if (storageRank >= 0 && storageRank < 10) {
      storageScore = 10 - storageRank; // Top node gets 10, 10th gets 1
    }
    
    const score = versionScore + geoScore + stabilityScore + storageScore;
    
    return {
      ...node,
      rank: 0, // assigned after sorting
      score,
      versionScore,
      geoScore,
      stabilityScore,
      storageScore,
    };
  });
  
  // Sort by score descending and assign ranks
  rankedNodes.sort((a, b) => b.score - a.score);
  rankedNodes.forEach((node, index) => {
    node.rank = index + 1;
  });
  
  return rankedNodes;
}

/**
 * Get score badge color based on score value
 */
export function getScoreBadgeColor(score: number): string {
  if (score >= 80) return 'green';
  if (score >= 60) return 'yellow';
  if (score >= 40) return 'orange';
  return 'red';
}

/**
 * Get rank badge color based on rank position
 */
export function getRankBadgeColor(rank: number): string {
  if (rank === 1) return 'gold';
  if (rank === 2) return 'silver';
  if (rank === 3) return 'bronze';
  if (rank <= 10) return 'blue';
  return 'gray';
}
