import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/index.js';
import { pnodes, snapshots } from '../db/schema.js';
import { desc, sql, gte, count } from 'drizzle-orm';
import { getCache, setCache, CACHE_KEYS, CACHE_TTL } from '../cache/redis.js';

const periodQuerySchema = z.object({
  period: z.enum(['24h', '7d', '30d', '90d']).optional().default('7d'),
});

// Helper to format bytes
function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let unitIndex = 0;
  let value = bytes;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex++;
  }
  return `${value.toFixed(2)} ${units[unitIndex]}`;
}

export async function statsRoutes(fastify: FastifyInstance) {
  /**
   * GET /api/stats - Current network stats
   */
  fastify.get('/', async (_request, _reply) => {
    const cacheKey = CACHE_KEYS.NETWORK_STATS;
    const cached = await getCache<unknown>(cacheKey);
    if (cached) {
      return cached;
    }
    
    // Get aggregate stats from pnodes table
    const [stats] = await db.select({
      totalPnodes: count(),
      totalStorageCommitted: sql<number>`sum(${pnodes.storageCommitted})`,
      totalStorageUsed: sql<number>`sum(${pnodes.storageUsed})`,
      avgUptime: sql<number>`avg(${pnodes.uptimeSeconds})`,
      publicCount: sql<number>`sum(case when ${pnodes.isPublic} = true then 1 else 0 end)`,
    }).from(pnodes);
    
    // Get latest snapshot for reference
    const [latestSnapshot] = await db.select()
      .from(snapshots)
      .orderBy(desc(snapshots.takenAt))
      .limit(1);
    
    const result = {
      total_pnodes: stats?.totalPnodes || 0,
      public_pnodes: Number(stats?.publicCount) || 0,
      private_pnodes: (stats?.totalPnodes || 0) - (Number(stats?.publicCount) || 0),
      storage: {
        total_committed: stats?.totalStorageCommitted || 0,
        total_committed_formatted: formatBytes(stats?.totalStorageCommitted),
        total_used: stats?.totalStorageUsed || 0,
        total_used_formatted: formatBytes(stats?.totalStorageUsed),
      },
      average_uptime_seconds: Math.round(stats?.avgUptime || 0),
      average_uptime_days: Math.round((stats?.avgUptime || 0) / 86400 * 10) / 10,
      last_snapshot: latestSnapshot ? {
        id: latestSnapshot.id,
        taken_at: latestSnapshot.takenAt,
        source_node: latestSnapshot.sourceNode,
        pnodes_observed: latestSnapshot.totalPnodesObserved,
      } : null,
      timestamp: new Date().toISOString(),
    };
    
    await setCache(cacheKey, result, CACHE_TTL.SHORT);
    return result;
  });
  
  /**
   * GET /api/stats/snapshots - List recent snapshots
   */
  fastify.get('/snapshots', async (request, _reply) => {
    const query = periodQuerySchema.parse(request.query);
    
    const periodMs = {
      '24h': 24 * 60 * 60 * 1000,
      '7d': 7 * 24 * 60 * 60 * 1000,
      '30d': 30 * 24 * 60 * 60 * 1000,
      '90d': 90 * 24 * 60 * 60 * 1000,
    }[query.period];
    const startTime = new Date(Date.now() - periodMs);
    
    const snapshotList = await db.select({
      id: snapshots.id,
      takenAt: snapshots.takenAt,
      sourceNode: snapshots.sourceNode,
      totalPnodesObserved: snapshots.totalPnodesObserved,
      totalStorageCommitted: snapshots.totalStorageCommitted,
      totalStorageUsed: snapshots.totalStorageUsed,
      versionDistribution: snapshots.versionDistribution,
    })
      .from(snapshots)
      .where(gte(snapshots.takenAt, startTime))
      .orderBy(desc(snapshots.takenAt))
      .limit(500);
    
    return {
      period: query.period,
      count: snapshotList.length,
      snapshots: snapshotList.map(s => ({
        id: s.id,
        taken_at: s.takenAt,
        source_node: s.sourceNode,
        pnodes_observed: s.totalPnodesObserved,
        storage_committed_gb: Math.round((s.totalStorageCommitted || 0) / 1e9),
        storage_used_gb: Math.round((s.totalStorageUsed || 0) / 1e9),
        version_distribution: s.versionDistribution,
      })),
    };
  });
  
  /**
   * GET /api/stats/network-size - pNode count over time
   */
  fastify.get('/network-size', async (request, _reply) => {
    const query = periodQuerySchema.parse(request.query);
    
    const cacheKey = `${CACHE_KEYS.NETWORK_STATS}:network-size:${query.period}`;
    const cached = await getCache<unknown>(cacheKey);
    if (cached) {
      return cached;
    }
    
    const periodMs = {
      '24h': 24 * 60 * 60 * 1000,
      '7d': 7 * 24 * 60 * 60 * 1000,
      '30d': 30 * 24 * 60 * 60 * 1000,
      '90d': 90 * 24 * 60 * 60 * 1000,
    }[query.period];
    const startTime = new Date(Date.now() - periodMs);
    
    const data = await db.select({
      takenAt: snapshots.takenAt,
      count: snapshots.totalPnodesObserved,
    })
      .from(snapshots)
      .where(gte(snapshots.takenAt, startTime))
      .orderBy(snapshots.takenAt);
    
    const result = {
      period: query.period,
      data_points: data.length,
      data: data.map(d => ({
        timestamp: d.takenAt,
        pnode_count: d.count,
      })),
    };
    
    await setCache(cacheKey, result, CACHE_TTL.MEDIUM);
    return result;
  });
  
  /**
   * GET /api/stats/storage-trend - Storage over time
   */
  fastify.get('/storage-trend', async (request, _reply) => {
    const query = periodQuerySchema.parse(request.query);
    
    const cacheKey = `${CACHE_KEYS.NETWORK_STATS}:storage-trend:${query.period}`;
    const cached = await getCache<unknown>(cacheKey);
    if (cached) {
      return cached;
    }
    
    const periodMs = {
      '24h': 24 * 60 * 60 * 1000,
      '7d': 7 * 24 * 60 * 60 * 1000,
      '30d': 30 * 24 * 60 * 60 * 1000,
      '90d': 90 * 24 * 60 * 60 * 1000,
    }[query.period];
    const startTime = new Date(Date.now() - periodMs);
    
    const data = await db.select({
      takenAt: snapshots.takenAt,
      totalCommitted: snapshots.totalStorageCommitted,
      totalUsed: snapshots.totalStorageUsed,
    })
      .from(snapshots)
      .where(gte(snapshots.takenAt, startTime))
      .orderBy(snapshots.takenAt);
    
    const result = {
      period: query.period,
      data_points: data.length,
      data: data.map(d => ({
        timestamp: d.takenAt,
        storage_committed_gb: Math.round((d.totalCommitted || 0) / 1e9),
        storage_used_gb: Math.round((d.totalUsed || 0) / 1e9),
      })),
    };
    
    await setCache(cacheKey, result, CACHE_TTL.MEDIUM);
    return result;
  });
  
  /**
   * GET /api/stats/version-trend - Version distribution over time
   */
  fastify.get('/version-trend', async (request, _reply) => {
    const query = periodQuerySchema.parse(request.query);
    
    const periodMs = {
      '24h': 24 * 60 * 60 * 1000,
      '7d': 7 * 24 * 60 * 60 * 1000,
      '30d': 30 * 24 * 60 * 60 * 1000,
      '90d': 90 * 24 * 60 * 60 * 1000,
    }[query.period];
    const startTime = new Date(Date.now() - periodMs);
    
    const data = await db.select({
      takenAt: snapshots.takenAt,
      versionDistribution: snapshots.versionDistribution,
      totalPnodes: snapshots.totalPnodesObserved,
    })
      .from(snapshots)
      .where(gte(snapshots.takenAt, startTime))
      .orderBy(snapshots.takenAt);
    
    return {
      period: query.period,
      data_points: data.length,
      data: data.map(d => ({
        timestamp: d.takenAt,
        total_pnodes: d.totalPnodes,
        versions: d.versionDistribution,
      })),
    };
  });
  
  /**
   * GET /api/stats/new-nodes - New pNodes discovered over time
   */
  fastify.get('/new-nodes', async (request, _reply) => {
    const query = periodQuerySchema.parse(request.query);
    
    const periodMs = {
      '24h': 24 * 60 * 60 * 1000,
      '7d': 7 * 24 * 60 * 60 * 1000,
      '30d': 30 * 24 * 60 * 60 * 1000,
      '90d': 90 * 24 * 60 * 60 * 1000,
    }[query.period];
    const startTime = new Date(Date.now() - periodMs);
    
    // Get pNodes first observed in the period
    const newNodes = await db.select({
      pubkey: pnodes.pubkey,
      firstObservedAt: pnodes.firstObservedAt,
      storageCommitted: pnodes.storageCommitted,
      version: pnodes.version,
    })
      .from(pnodes)
      .where(gte(pnodes.firstObservedAt, startTime))
      .orderBy(desc(pnodes.firstObservedAt));
    
    // Group by day
    const byDay: Record<string, number> = {};
    for (const node of newNodes) {
      const day = node.firstObservedAt.toISOString().split('T')[0] ?? 'unknown';
      byDay[day] = (byDay[day] ?? 0) + 1;
    }
    
    return {
      period: query.period,
      total_new: newNodes.length,
      by_day: Object.entries(byDay).map(([date, count]) => ({ date, count })),
      recent: newNodes.slice(0, 20).map(n => ({
        pubkey: n.pubkey,
        first_observed_at: n.firstObservedAt,
        storage_committed_gb: Math.round((n.storageCommitted || 0) / 1e9),
        version: n.version,
      })),
    };
  });
}
