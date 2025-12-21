import { eq, desc, sql, and, gte, lte } from 'drizzle-orm';
import { db, pnodes, creditsHistory } from '../db/index.js';
import { podCreditsClient, type PodCreditsWithRank } from '../prpc/credits-client.js';
import { deleteCache, CACHE_KEYS } from '../cache/redis.js';

export interface LeaderboardEntry {
  id: string;
  pubkey: string;
  credits: number;
  rank: number;
  creditsChange: number | null;
  uptimePercentage: number | null;
  status: string;
  version: string | null;
}

export interface CreditsStats {
  totalCredits: number;
  totalPods: number;
  averageCredits: number;
  medianCredits: number;
  topPodCredits: number;
  lastUpdated: string;
}

export class CreditsService {
  /**
   * Fetch and sync credits from the pod credits API
   */
  async syncCredits(): Promise<{ updated: number; new: number }> {
    let updated = 0;
    let newPods = 0;

    try {
      const creditsData = await podCreditsClient.getPodCreditsWithRanks();

      for (const pod of creditsData) {
        const result = await this.updatePodCredits(pod);
        if (result.isNew) {
          newPods++;
        } else {
          updated++;
        }
      }

      // Update ranks for all pods
      await this.recalculateRanks();

      // Invalidate caches
      await deleteCache(CACHE_KEYS.PNODE_LIST);

      console.log(`[Credits] Synced ${updated} updated, ${newPods} new pods`);
    } catch (error) {
      console.error('[Credits] Sync error:', error);
    }

    return { updated, new: newPods };
  }

  /**
   * Update credits for a single pod
   */
  private async updatePodCredits(pod: PodCreditsWithRank): Promise<{ isNew: boolean }> {
    // Find existing pNode by pubkey
    const [existing] = await db
      .select()
      .from(pnodes)
      .where(eq(pnodes.pubkey, pod.pod_id))
      .limit(1);

    if (existing) {
      const previousCredits = existing.credits ?? 0;
      const creditsChange = pod.credits - previousCredits;

      // Update pNode with new credits
      await db
        .update(pnodes)
        .set({
          credits: pod.credits,
          creditsRank: pod.rank,
          creditsUpdatedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(pnodes.id, existing.id));

      // Record credits history if there's a change
      if (creditsChange !== 0) {
        await db.insert(creditsHistory).values({
          pnodeId: existing.id,
          credits: pod.credits,
          previousCredits,
          creditsChange,
          rank: pod.rank,
        });
      }

      return { isNew: false };
    }

    // Create new pNode if not exists (discovered via credits API)
    const [newPNode] = await db
      .insert(pnodes)
      .values({
        pubkey: pod.pod_id,
        credits: pod.credits,
        creditsRank: pod.rank,
        creditsUpdatedAt: new Date(),
        status: 'unknown',
      })
      .returning();

    // Record initial credits
    await db.insert(creditsHistory).values({
      pnodeId: newPNode!.id,
      credits: pod.credits,
      previousCredits: 0,
      creditsChange: pod.credits,
      rank: pod.rank,
    });

    return { isNew: true };
  }

  /**
   * Recalculate ranks based on current credits
   */
  private async recalculateRanks(): Promise<void> {
    await db.execute(sql`
      UPDATE pnodes
      SET credits_rank = ranked.rank
      FROM (
        SELECT id, ROW_NUMBER() OVER (ORDER BY credits DESC NULLS LAST) as rank
        FROM pnodes
        WHERE credits IS NOT NULL
      ) ranked
      WHERE pnodes.id = ranked.id
    `);
  }

  /**
   * Get leaderboard with pagination
   */
  async getLeaderboard(options: { limit?: number; offset?: number } = {}): Promise<{
    entries: LeaderboardEntry[];
    total: number;
  }> {
    const { limit = 50, offset = 0 } = options;

    const [countResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(pnodes)
      .where(sql`${pnodes.credits} IS NOT NULL AND ${pnodes.credits} > 0`);

    const total = countResult?.count ?? 0;

    const entries = await db
      .select({
        id: pnodes.id,
        pubkey: pnodes.pubkey,
        credits: pnodes.credits,
        rank: pnodes.creditsRank,
        uptimePercentage: pnodes.uptimePercentage,
        status: pnodes.status,
        version: pnodes.version,
      })
      .from(pnodes)
      .where(sql`${pnodes.credits} IS NOT NULL`)
      .orderBy(desc(pnodes.credits))
      .limit(limit)
      .offset(offset);

    // Get recent credits changes
    const entriesWithChanges: LeaderboardEntry[] = [];
    for (const entry of entries) {
      const [recentHistory] = await db
        .select({ creditsChange: creditsHistory.creditsChange })
        .from(creditsHistory)
        .where(eq(creditsHistory.pnodeId, entry.id))
        .orderBy(desc(creditsHistory.recordedAt))
        .limit(1);

      entriesWithChanges.push({
        id: entry.id,
        pubkey: entry.pubkey,
        credits: entry.credits ?? 0,
        rank: entry.rank ?? 0,
        creditsChange: recentHistory?.creditsChange ?? null,
        uptimePercentage: entry.uptimePercentage,
        status: entry.status,
        version: entry.version,
      });
    }

    return { entries: entriesWithChanges, total };
  }

  /**
   * Get credits history for a specific pNode
   */
  async getCreditsHistory(pnodeId: string, options: { from?: Date; to?: Date; limit?: number } = {}) {
    const { from, to, limit = 100 } = options;

    const conditions = [eq(creditsHistory.pnodeId, pnodeId)];
    if (from) {
      conditions.push(gte(creditsHistory.recordedAt, from));
    }
    if (to) {
      conditions.push(lte(creditsHistory.recordedAt, to));
    }

    const history = await db
      .select()
      .from(creditsHistory)
      .where(and(...conditions))
      .orderBy(desc(creditsHistory.recordedAt))
      .limit(limit);

    return history;
  }

  /**
   * Get network-wide credits statistics
   */
  async getCreditsStats(): Promise<CreditsStats> {
    const result = await db.execute(sql`
      SELECT
        COALESCE(SUM(credits), 0) as total_credits,
        COUNT(*) FILTER (WHERE credits IS NOT NULL AND credits > 0) as total_pods,
        COALESCE(AVG(credits) FILTER (WHERE credits > 0), 0) as average_credits,
        COALESCE(MAX(credits), 0) as top_credits,
        PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY credits) FILTER (WHERE credits > 0) as median_credits
      FROM pnodes
    `);

    const statsRow = result[0];
    if (!statsRow) {
      throw new Error('Failed to fetch credits statistics');
    }
    const stats = statsRow as {
      total_credits: number;
      total_pods: number;
      average_credits: number;
      top_credits: number;
      median_credits: number;
    };

    return {
      totalCredits: stats?.total_credits ?? 0,
      totalPods: stats?.total_pods ?? 0,
      averageCredits: stats?.average_credits ?? 0,
      medianCredits: stats?.median_credits ?? 0,
      topPodCredits: stats?.top_credits ?? 0,
      lastUpdated: new Date().toISOString(),
    };
  }

  /**
   * Get pNodes that gained or lost the most credits recently
   */
  async getTopMovers(limit: number = 10): Promise<{
    gainers: { pubkey: string; creditsChange: number; currentCredits: number }[];
    losers: { pubkey: string; creditsChange: number; currentCredits: number }[];
  }> {
    const recentHistory = await db.execute(sql`
      WITH latest_changes AS (
        SELECT DISTINCT ON (pnode_id)
          pnode_id,
          credits_change,
          credits
        FROM credits_history
        WHERE credits_change IS NOT NULL
        ORDER BY pnode_id, recorded_at DESC
      )
      SELECT
        p.pubkey,
        lc.credits_change,
        lc.credits as current_credits
      FROM latest_changes lc
      JOIN pnodes p ON p.id = lc.pnode_id
      ORDER BY lc.credits_change DESC
    `);

    const changes = recentHistory as unknown as {
      pubkey: string;
      credits_change: number;
      current_credits: number;
    }[];

    const gainers = changes
      .filter((c) => c.credits_change > 0)
      .slice(0, limit)
      .map((c) => ({
        pubkey: c.pubkey,
        creditsChange: c.credits_change,
        currentCredits: c.current_credits,
      }));

    const losers = changes
      .filter((c) => c.credits_change < 0)
      .sort((a, b) => a.credits_change - b.credits_change)
      .slice(0, limit)
      .map((c) => ({
        pubkey: c.pubkey,
        creditsChange: c.credits_change,
        currentCredits: c.current_credits,
      }));

    return { gainers, losers };
  }
}

export const creditsService = new CreditsService();

