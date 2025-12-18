import { eq, desc, sql, and, gte, lte, like, or } from 'drizzle-orm';
import { db, pnodes, pnodeStats, pnodeEvents, type PNode, type NewPNode } from '../db/index.js';
import { getCache, setCache, deleteCache, CACHE_KEYS, CACHE_TTL } from '../cache/redis.js';
import {
  discoverFromSeedNodes,
  queryPNodeStats,
  parseAddress,
  normalizePodStats,
  DEFAULT_PRPC_PORT,
  type PodWithStats,
} from '../prpc/client.js';

export interface PNodeFilters {
  status?: string;
  search?: string;
  version?: string;
  limit?: number;
  offset?: number;
  sortBy?: 'lastSeenAt' | 'firstSeenAt' | 'status';
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

export class PNodeService {
  /**
   * Get all pNodes with filtering and pagination
   */
  async getPNodes(filters: PNodeFilters = {}): Promise<PaginatedResult<PNode>> {
    const { status, search, version, limit = 50, offset = 0 } = filters;

    // Try cache first for unfiltered requests
    if (!status && !search && !version && offset === 0) {
      const cached = await getCache<PaginatedResult<PNode>>(CACHE_KEYS.PNODE_LIST);
      if (cached) return cached;
    }

    // Build conditions
    const conditions = [];
    if (status) {
      conditions.push(eq(pnodes.status, status));
    }
    if (version) {
      conditions.push(eq(pnodes.version, version));
    }
    if (search) {
      conditions.push(
        or(
          like(pnodes.pubkey, `%${search}%`),
          like(pnodes.ipAddress, `%${search}%`)
        )
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Get total count
    const [countResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(pnodes)
      .where(whereClause);

    const total = countResult?.count ?? 0;

    // Get paginated results
    const data = await db
      .select()
      .from(pnodes)
      .where(whereClause)
      .orderBy(desc(pnodes.lastSeenAt))
      .limit(limit)
      .offset(offset);

    const result: PaginatedResult<PNode> = {
      data,
      total,
      limit,
      offset,
      hasMore: offset + data.length < total,
    };

    // Cache unfiltered first page
    if (!status && !search && !version && offset === 0) {
      await setCache(CACHE_KEYS.PNODE_LIST, result, CACHE_TTL.SHORT);
    }

    return result;
  }

  /**
   * Get a single pNode by ID
   */
  async getPNodeById(id: string): Promise<PNode | null> {
    const cached = await getCache<PNode>(CACHE_KEYS.PNODE_DETAIL(id));
    if (cached) return cached;

    const [pnode] = await db.select().from(pnodes).where(eq(pnodes.id, id)).limit(1);

    if (pnode) {
      await setCache(CACHE_KEYS.PNODE_DETAIL(id), pnode, CACHE_TTL.MEDIUM);
    }

    return pnode ?? null;
  }

  /**
   * Get a pNode by pubkey
   */
  async getPNodeByPubkey(pubkey: string): Promise<PNode | null> {
    const [pnode] = await db.select().from(pnodes).where(eq(pnodes.pubkey, pubkey)).limit(1);
    return pnode ?? null;
  }

  /**
   * Get historical stats for a pNode
   */
  async getPNodeStats(
    pnodeId: string,
    options: { from?: Date; to?: Date; limit?: number } = {}
  ) {
    const { from, to, limit = 100 } = options;

    const conditions = [eq(pnodeStats.pnodeId, pnodeId)];
    if (from) {
      conditions.push(gte(pnodeStats.recordedAt, from));
    }
    if (to) {
      conditions.push(lte(pnodeStats.recordedAt, to));
    }

    const stats = await db
      .select()
      .from(pnodeStats)
      .where(and(...conditions))
      .orderBy(desc(pnodeStats.recordedAt))
      .limit(limit);

    return stats;
  }

  /**
   * Get events for a pNode
   */
  async getPNodeEvents(pnodeId: string, limit: number = 50) {
    const events = await db
      .select()
      .from(pnodeEvents)
      .where(eq(pnodeEvents.pnodeId, pnodeId))
      .orderBy(desc(pnodeEvents.occurredAt))
      .limit(limit);

    return events;
  }

  /**
   * Discover pNodes from seed nodes using get-pods-with-stats
   */
  async discoverPNodes(): Promise<{ discovered: number; updated: number; total: number }> {
    let discovered = 0;
    let updated = 0;

    try {
      console.log('[PNodeService] Discovering pNodes from seed nodes...');
      const { pods, queriedNodes, successfulNodes } = await discoverFromSeedNodes();

      console.log(`[PNodeService] Queried ${queriedNodes} seed nodes, ${successfulNodes} responded with ${pods.length} unique pods`);

      for (const pod of pods) {
        const result = await this.upsertPNodeFromStats(pod);
        if (result.isNew) {
          discovered++;
        } else {
          updated++;
        }
      }

      // Invalidate cache after discovery
      await deleteCache(CACHE_KEYS.PNODE_LIST);
    } catch (error) {
      console.error('[PNodeService] Error discovering pNodes:', error);
    }

    return { discovered, updated, total: discovered + updated };
  }

  /**
   * Insert or update a pNode from PodWithStats data
   */
  async upsertPNodeFromStats(pod: PodWithStats): Promise<{ pnode: PNode; isNew: boolean }> {
    const normalized = normalizePodStats(pod);
    const existing = await this.getPNodeByPubkey(pod.pubkey);

    if (existing) {
      // Update existing pNode
      const [updated] = await db
        .update(pnodes)
        .set({
          ipAddress: normalized.ipAddress,
          port: normalized.port,
          version: normalized.version,
          status: 'online', // If we got data, it's online
          lastSeenAt: normalized.lastSeenTimestamp,
          updatedAt: new Date(),
        })
        .where(eq(pnodes.id, existing.id))
        .returning();

      // Record stats from discovery
      await this.recordStatsFromPod(existing.id, pod);
      await deleteCache(CACHE_KEYS.PNODE_DETAIL(existing.id));

      return { pnode: updated!, isNew: false };
    }

    // Insert new pNode
    const newPNode: NewPNode = {
      pubkey: pod.pubkey,
      ipAddress: normalized.ipAddress,
      port: normalized.port,
      version: normalized.version,
      status: 'online',
      firstSeenAt: new Date(),
      lastSeenAt: normalized.lastSeenTimestamp,
    };

    const [created] = await db.insert(pnodes).values(newPNode).returning();

    // Record discovery event
    await db.insert(pnodeEvents).values({
      pnodeId: created!.id,
      eventType: 'discovered',
      description: `pNode discovered via seed node gossip`,
      metadata: {
        version: pod.version,
        isPublic: pod.is_public,
      },
    });

    // Record initial stats
    await this.recordStatsFromPod(created!.id, pod);

    return { pnode: created!, isNew: true };
  }

  /**
   * Record stats from PodWithStats
   */
  private async recordStatsFromPod(pnodeId: string, pod: PodWithStats): Promise<void> {
    await db.insert(pnodeStats).values({
      pnodeId,
      totalStorage: pod.storage_committed / (1024 * 1024 * 1024), // Convert bytes to GB
      usedStorage: pod.storage_used / (1024 * 1024 * 1024),
      diskUsage: pod.storage_usage_percent,
      uptimeSeconds: pod.uptime,
      rawStats: pod as unknown as Record<string, unknown>,
    });
  }

  /**
   * Poll a specific pNode for stats and update database
   */
  async pollPNode(pnode: PNode): Promise<boolean> {
    if (!pnode.ipAddress) {
      return false;
    }

    // Use default pRPC port (6000) for v0.7.0+ pNodes
    const rpcPort = DEFAULT_PRPC_PORT;
    const result = await queryPNodeStats(pnode.ipAddress, rpcPort);

    // Track uptime - increment total checks
    const totalChecks = (pnode.totalChecks ?? 0) + 1;

    if (!result.success) {
      // Calculate new uptime percentage (failed check)
      const successfulChecks = pnode.successfulChecks ?? 0;
      const uptimePercentage = totalChecks > 0 ? (successfulChecks / totalChecks) * 100 : 0;

      // Mark as offline if previously online
      if (pnode.status === 'online') {
        await db
          .update(pnodes)
          .set({
            status: 'offline',
            totalChecks,
            uptimePercentage,
            updatedAt: new Date(),
          })
          .where(eq(pnodes.id, pnode.id));

        await db.insert(pnodeEvents).values({
          pnodeId: pnode.id,
          eventType: 'offline',
          previousValue: 'online',
          newValue: 'offline',
          description: `pNode became unreachable: ${result.error}`,
        });

        await deleteCache(CACHE_KEYS.PNODE_DETAIL(pnode.id));
      } else {
        // Just update the check counts
        await db
          .update(pnodes)
          .set({ totalChecks, uptimePercentage, updatedAt: new Date() })
          .where(eq(pnodes.id, pnode.id));
      }
      return false;
    }

    // Successful check - update uptime
    const successfulChecks = (pnode.successfulChecks ?? 0) + 1;
    const uptimePercentage = totalChecks > 0 ? (successfulChecks / totalChecks) * 100 : 100;

    // Find this node's stats in the response
    const selfStats = result.stats;
    
    // Update pNode info
    const wasOffline = pnode.status !== 'online';
    await db
      .update(pnodes)
      .set({
        status: 'online',
        version: selfStats?.version ?? pnode.version,
        lastSeenAt: new Date(),
        totalChecks,
        successfulChecks,
        uptimePercentage,
        updatedAt: new Date(),
      })
      .where(eq(pnodes.id, pnode.id));

    // Record online event if was offline
    if (wasOffline) {
      await db.insert(pnodeEvents).values({
        pnodeId: pnode.id,
        eventType: 'online',
        previousValue: pnode.status,
        newValue: 'online',
        description: 'pNode came online',
      });
    }

    // Record stats if we found this node's data
    if (selfStats) {
      await this.recordStatsFromPod(pnode.id, selfStats);
    }

    // Also process any other pods we discovered
    if (result.allPods) {
      for (const pod of result.allPods) {
        // Skip the node we just polled
        if (pod.pubkey === pnode.pubkey) continue;
        
        // Upsert other discovered nodes
        await this.upsertPNodeFromStats(pod);
      }
    }

    await deleteCache(CACHE_KEYS.PNODE_DETAIL(pnode.id));
    await deleteCache(CACHE_KEYS.PNODE_STATS(pnode.id));

    return true;
  }

  /**
   * Get unique versions in use
   */
  async getVersions(): Promise<string[]> {
    const result = await db
      .selectDistinct({ version: pnodes.version })
      .from(pnodes)
      .where(sql`${pnodes.version} IS NOT NULL`);

    return result.map((r) => r.version).filter((v): v is string => v !== null);
  }

  /**
   * Get status distribution
   */
  async getStatusDistribution(): Promise<Record<string, number>> {
    const result = await db
      .select({
        status: pnodes.status,
        count: sql<number>`count(*)::int`,
      })
      .from(pnodes)
      .groupBy(pnodes.status);

    return Object.fromEntries(result.map((r) => [r.status, r.count]));
  }
}

export const pnodeService = new PNodeService();
