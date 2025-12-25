/**
 * Health Scoring Service
 * 
 * Calculates health scores for pNodes based on multiple metrics:
 * - Uptime (40%): Historical uptime percentage
 * - Response Time (20%): Average pRPC response latency
 * - Consistency (20%): Variance in response times
 * - Version Currency (10%): Running latest version?
 * - Network Participation (10%): Peers count relative to average
 */

import { sql } from 'drizzle-orm';
import { db, pnodes } from '../db/index.js';
import { getCache, setCache, CACHE_KEYS, CACHE_TTL } from '../cache/redis.js';
import type { HealthScore, HealthGrade, ScoreBreakdown } from '../prpc/types.js';

// Score weights
const WEIGHTS = {
  uptime: 0.40,
  responseTime: 0.20,
  consistency: 0.20,
  version: 0.10,
  network: 0.10,
} as const;

// Thresholds for scoring
const THRESHOLDS = {
  // Response time thresholds (ms)
  responseTimeExcellent: 500,
  responseTimeGood: 1000,
  responseTimeFair: 2000,
  responseTimePoor: 5000,
  
  // Consistency thresholds (coefficient of variation)
  consistencyExcellent: 0.1,
  consistencyGood: 0.25,
  consistencyFair: 0.5,
  consistencyPoor: 1.0,
};

/**
 * Convert numeric score to letter grade
 */
function scoreToGrade(score: number): HealthGrade {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';
  return 'F';
}

/**
 * Calculate consistency score based on coefficient of variation
 */
function calculateConsistencyScore(cv: number): number {
  if (cv <= THRESHOLDS.consistencyExcellent) return 100;
  if (cv <= THRESHOLDS.consistencyGood) return 80;
  if (cv <= THRESHOLDS.consistencyFair) return 60;
  if (cv <= THRESHOLDS.consistencyPoor) return 40;
  return 20;
}

/**
 * Health Scoring Service class
 */
export class ScoringService {
  private latestVersion: string | null = null;
  private avgPeersCount: number = 0;

  /**
   * Calculate health score for a single pNode
   */
  async calculateScore(pnodeId: string): Promise<HealthScore> {
    // Try cache first
    const cacheKey = `${CACHE_KEYS.PNODE_DETAIL(pnodeId)}:score`;
    const cached = await getCache<HealthScore>(cacheKey);
    if (cached) return cached;

    // Get pNode data
    const [pnode] = await db.select().from(pnodes).where(sql`${pnodes.id} = ${pnodeId}`).limit(1);
    
    if (!pnode) {
      throw new Error(`pNode not found: ${pnodeId}`);
    }

    // Get recent stats for this pNode
    const recentStats = await db.execute(sql`
      SELECT 
        AVG(cpu_usage) as avg_cpu,
        AVG(memory_usage) as avg_memory,
        STDDEV(cpu_usage) as stddev_cpu,
        COUNT(*) as stat_count
      FROM pnode_stats
      WHERE pnode_id = ${pnodeId}
        AND recorded_at > NOW() - INTERVAL '24 hours'
    `);

    const statsRow = recentStats[0] as {
      avg_cpu: number | null;
      avg_memory: number | null;
      stddev_cpu: number | null;
      stat_count: number;
    } | undefined;

    // Calculate individual scores
    const breakdown = await this.calculateBreakdown(pnode, statsRow);
    
    // Calculate weighted overall score
    const overall = Math.round(
      breakdown.uptime * WEIGHTS.uptime +
      breakdown.responseTime * WEIGHTS.responseTime +
      breakdown.consistency * WEIGHTS.consistency +
      breakdown.versionScore * WEIGHTS.version +
      breakdown.networkScore * WEIGHTS.network
    );

    const score: HealthScore = {
      overall,
      grade: scoreToGrade(overall),
      breakdown,
      calculatedAt: new Date(),
    };

    // Cache for 5 minutes
    await setCache(cacheKey, score, CACHE_TTL.SHORT);

    return score;
  }

  /**
   * Calculate score breakdown for a pNode
   */
  private async calculateBreakdown(
    pnode: typeof pnodes.$inferSelect,
    stats: { avg_cpu: number | null; avg_memory: number | null; stddev_cpu: number | null; stat_count: number } | undefined
  ): Promise<ScoreBreakdown> {
    // Ensure we have network averages
    await this.updateNetworkAverages();

    // Uptime score (0-100)
    const uptimeScore = Math.min(100, Math.round(pnode.uptimePercentage ?? 0));

    // Response time score - estimate based on success rate
    // If we had actual response times, we'd use those
    const successRate = pnode.totalChecks && pnode.totalChecks > 0
      ? ((pnode.successfulChecks ?? 0) / pnode.totalChecks) * 100
      : 50; // Default to 50% if no data
    const responseTimeScore = Math.round(successRate);

    // Consistency score - based on CPU variance if available
    let consistencyScore = 70; // Default
    if (stats && stats.stddev_cpu !== null && stats.avg_cpu !== null && stats.avg_cpu > 0) {
      const cv = stats.stddev_cpu / stats.avg_cpu;
      consistencyScore = calculateConsistencyScore(cv);
    }

    // Version score
    const versionScore = await this.calculateVersionScore(pnode.version);

    // Network participation score - based on being online and responsive
    const networkScore = pnode.status === 'online' ? 100 : 
                        pnode.status === 'unknown' ? 50 : 20;

    return {
      uptime: uptimeScore,
      responseTime: responseTimeScore,
      consistency: consistencyScore,
      versionScore,
      networkScore,
    };
  }

  /**
   * Calculate version score (100 if latest, less for older versions)
   */
  private async calculateVersionScore(version: string | null): Promise<number> {
    if (!version) return 50;

    // Get latest version if not cached
    if (!this.latestVersion) {
      const result = await db.execute(sql`
        SELECT version, COUNT(*) as count
        FROM pnodes
        WHERE version IS NOT NULL
        GROUP BY version
        ORDER BY count DESC
        LIMIT 1
      `);
      const row = result[0] as { version: string } | undefined;
      this.latestVersion = row?.version ?? version;
    }

    // Simple comparison - exact match is 100, otherwise 70
    return version === this.latestVersion ? 100 : 70;
  }

  /**
   * Update cached network averages
   */
  private async updateNetworkAverages(): Promise<void> {
    const result = await db.execute(sql`
      SELECT AVG(peers_count) as avg_peers
      FROM pnode_stats
      WHERE recorded_at > NOW() - INTERVAL '1 hour'
    `);
    const row = result[0] as { avg_peers: number | null } | undefined;
    this.avgPeersCount = row?.avg_peers ?? 0;
  }

  /**
   * Calculate scores for all pNodes (batch operation)
   */
  async calculateAllScores(): Promise<Map<string, HealthScore>> {
    const allPNodes = await db.select().from(pnodes);
    const scores = new Map<string, HealthScore>();

    // Update network averages once
    await this.updateNetworkAverages();

    for (const pnode of allPNodes) {
      try {
        const score = await this.calculateScore(pnode.id);
        scores.set(pnode.id, score);
      } catch (error) {
        console.error(`[Scoring] Error calculating score for ${pnode.id}:`, error);
      }
    }

    return scores;
  }

  /**
   * Update health scores in the database
   */
  async updateHealthScores(): Promise<{ updated: number; errors: number }> {
    console.log('[Scoring] Updating health scores for all pNodes...');
    
    const allPNodes = await db.select({ id: pnodes.id }).from(pnodes);
    let updated = 0;
    let errors = 0;

    for (const pnode of allPNodes) {
      try {
        const score = await this.calculateScore(pnode.id);
        
        await db.execute(sql`
          UPDATE pnodes
          SET health_score = ${score.overall}
          WHERE id = ${pnode.id}
        `);
        
        updated++;
      } catch (error) {
        console.error(`[Scoring] Error updating score for ${pnode.id}:`, error);
        errors++;
      }
    }

    console.log(`[Scoring] Updated ${updated} scores, ${errors} errors`);
    return { updated, errors };
  }

  /**
   * Get score distribution across the network
   */
  async getScoreDistribution(): Promise<{
    gradeA: number;
    gradeB: number;
    gradeC: number;
    gradeD: number;
    gradeF: number;
    avgScore: number;
  }> {
    const scores = await this.calculateAllScores();
    
    let gradeA = 0, gradeB = 0, gradeC = 0, gradeD = 0, gradeF = 0;
    let totalScore = 0;

    for (const score of scores.values()) {
      totalScore += score.overall;
      switch (score.grade) {
        case 'A': gradeA++; break;
        case 'B': gradeB++; break;
        case 'C': gradeC++; break;
        case 'D': gradeD++; break;
        case 'F': gradeF++; break;
      }
    }

    return {
      gradeA,
      gradeB,
      gradeC,
      gradeD,
      gradeF,
      avgScore: scores.size > 0 ? Math.round(totalScore / scores.size) : 0,
    };
  }

  /**
   * Clear cached scores
   */
  clearCache(): void {
    this.latestVersion = null;
    this.avgPeersCount = 0;
  }
}

// Singleton instance
export const scoringService = new ScoringService();
