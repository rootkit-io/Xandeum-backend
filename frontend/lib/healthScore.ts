/**
 * Health score calculation for frontend (client-side compatible)
 */

import type { RawPNode } from './prpc'

export interface HealthMetrics {
  availabilityScore: number // 0-100
  versionHealthScore: number // 0-100
  distributionScore: number // 0-100
  overallScore: number // 0-100
  totalNodes: number
  onlineNodes: number
  uniqueCountries: number
  atRiskNodes: number
  versionDistribution: Record<string, number>
  latestVersion: string
}

// Current known stable version
const LATEST_VERSION = '0.8.0'

/**
 * Calculate network health metrics from pNodes data
 */
export function calculateHealthMetrics(nodes: RawPNode[]): HealthMetrics {
  const totalNodes = nodes.length
  const onlineNodes = nodes.length // All returned nodes are considered online

  // Availability Score (40% weight) - 100% if all nodes are online
  const availabilityScore = totalNodes > 0 ? (onlineNodes / totalNodes) * 100 : 0

  // Version Health Score (35% weight) - Higher if more nodes on latest version
  const versionCounts: Record<string, number> = {}
  nodes.forEach((node) => {
    const version = node.version || 'unknown'
    versionCounts[version] = (versionCounts[version] || 0) + 1
  })

  const nodesOnLatest = versionCounts[LATEST_VERSION] || 0
  const versionHealthScore =
    totalNodes > 0 ? (nodesOnLatest / totalNodes) * 100 : 0

  // Distribution Score (25% weight) - estimated from IP ranges
  // Since we don't have geo data client-side, we estimate from IP prefixes
  const ipPrefixes = new Set(
    nodes.map((n) => n.address?.split('.').slice(0, 2).join('.')).filter(Boolean)
  )
  const uniqueCountries = ipPrefixes.size

  const idealCountries = 10
  const distributionScore = Math.min((uniqueCountries / idealCountries) * 100, 100)

  // Overall: (Availability × 40%) + (Version × 35%) + (Distribution × 25%)
  const overallScore = Math.round(
    availabilityScore * 0.4 +
      versionHealthScore * 0.35 +
      distributionScore * 0.25
  )

  // At-Risk: Nodes not on latest version
  const atRiskNodes = nodes.filter((n) => n.version !== LATEST_VERSION).length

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
  }
}

/**
 * Get health status color based on score
 */
export function getHealthColor(score: number): string {
  if (score >= 80) return 'text-green-500'
  if (score >= 60) return 'text-yellow-500'
  return 'text-red-500'
}

/**
 * Get health status background color based on score
 */
export function getHealthBgColor(score: number): string {
  if (score >= 80) return 'bg-green-500'
  if (score >= 60) return 'bg-yellow-500'
  return 'bg-red-500'
}

/**
 * Get health status label
 */
export function getHealthLabel(score: number): string {
  if (score >= 80) return 'Healthy'
  if (score >= 60) return 'Warning'
  return 'Critical'
}
