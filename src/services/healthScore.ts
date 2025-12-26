import type { PNode } from '../db/schema.js';

export interface HealthMetrics {
  availabilityScore: number; // 0-100
  versionHealthScore: number; // 0-100
  distributionScore: number; // 0-100
  overallScore: number; // 0-100
  totalNodes: number;
  onlineNodes: number;
  uniqueCountries: number;
  atRiskNodes: number;
  versionDistribution: Record<string, number>;
  latestVersion: string;
}

// Current known stable version
const LATEST_VERSION = '0.8.0';

/**
 * Calculate network health metrics from pNodes data
 */
export function calculateHealthMetrics(nodes: PNode[]): HealthMetrics {
  const totalNodes = nodes.length;
  const onlineNodes = nodes.length; // All returned nodes are considered online
  
  // Availability Score (40% weight) - 100% if all nodes are online
  const availabilityScore = totalNodes > 0 ? (onlineNodes / totalNodes) * 100 : 0;
  
  // Version Health Score (35% weight) - Higher if more nodes on latest version
  const versionCounts: Record<string, number> = {};
  nodes.forEach(node => {
    const version = node.version || 'unknown';
    versionCounts[version] = (versionCounts[version] || 0) + 1;
  });
  
  const nodesOnLatest = versionCounts[LATEST_VERSION] || 0;
  const versionHealthScore = totalNodes > 0 ? (nodesOnLatest / totalNodes) * 100 : 0;
  
  // Distribution Score (25% weight) - Higher if nodes spread across countries
  const countries = new Set(
    nodes.map(n => n.country).filter((c): c is string => Boolean(c))
  );
  const uniqueCountries = countries.size;
  
  // Ideal: 10+ countries for 100%
  const idealCountries = 10;
  const distributionScore = Math.min((uniqueCountries / idealCountries) * 100, 100);
  
  // Overall: (Availability × 40%) + (Version × 35%) + (Distribution × 25%)
  const overallScore = Math.round(
    (availabilityScore * 0.4) + 
    (versionHealthScore * 0.35) + 
    (distributionScore * 0.25)
  );
  
  // At-Risk: Nodes not on latest version or missing geo data
  const atRiskNodes = nodes.filter(n => 
    n.version !== LATEST_VERSION || !n.country
  ).length;
  
  return {
    availabilityScore: Math.round(availabilityScore),
    versionHealthScore: Math.round(versionHealthScore),
    distributionScore: Math.round(distributionScore),
    overallScore,
    totalNodes,
    onlineNodes,
    uniqueCountries,
    atRiskNodes,
    versionDistribution: versionCounts,
    latestVersion: LATEST_VERSION,
  };
}

/**
 * Get health status color based on score
 */
export function getHealthColor(score: number): 'green' | 'yellow' | 'red' {
  if (score >= 80) return 'green';
  if (score >= 60) return 'yellow';
  return 'red';
}

/**
 * Get health status label
 */
export function getHealthLabel(score: number): 'Healthy' | 'Warning' | 'Critical' {
  if (score >= 80) return 'Healthy';
  if (score >= 60) return 'Warning';
  return 'Critical';
}
