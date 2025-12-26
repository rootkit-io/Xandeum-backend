import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/index.js';
import { pnodes, pnodeObservations, nodeBadges } from '../db/schema.js';
import { eq, desc, asc, like, sql, and, gte } from 'drizzle-orm';
import { getCache, setCache, CACHE_KEYS, CACHE_TTL } from '../cache/redis.js';
import { triggerSnapshot } from '../jobs/collector.js';
import { calculateNodeRanking, getScoreBadgeColor, getRankBadgeColor } from '../services/nodeRanking.js';
import { calculateHealthMetrics, getHealthColor, getHealthLabel } from '../services/healthScore.js';
import { getNodeBadges, getBadgeDetails, BADGE_DEFINITIONS, type BadgeType } from '../services/badges.js';
import { getGeographicDistribution } from '../services/geo.js';

// Query schemas
const listQuerySchema = z.object({
  search: z.string().optional(),
  sort: z.enum(['storage_committed', 'storage_used', 'uptime', 'last_observed', 'observation_count']).optional().default('storage_committed'),
  order: z.enum(['asc', 'desc']).optional().default('desc'),
  limit: z.coerce.number().min(1).max(500).optional().default(100),
  offset: z.coerce.number().min(0).optional().default(0),
  version: z.string().optional(),
  is_public: z.enum(['true', 'false']).optional(),
});

const historyQuerySchema = z.object({
  period: z.enum(['24h', '7d', '30d', '90d']).optional().default('7d'),
  limit: z.coerce.number().min(1).max(1000).optional().default(100),
});

const rankingQuerySchema = z.object({
  sort: z.enum(['storage_committed', 'storage_used', 'uptime', 'observation_count']).optional().default('storage_committed'),
  limit: z.coerce.number().min(1).max(100).optional().default(50),
});

// Helper to format bytes to human readable
function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let unitIndex = 0;
  let value = bytes;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex++;
  }
  return `${value.toFixed(2)} ${units[unitIndex]}`;
}

// Helper to format uptime
function formatUptime(seconds: number | null | undefined): string {
  if (!seconds) return '0s';
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export async function pnodesRoutes(fastify: FastifyInstance) {
  /**
   * GET /api/pnodes - List all pNodes with search and filtering
   */
  fastify.get('/', async (request, _reply) => {
    const query = listQuerySchema.parse(request.query);
    
    // Build cache key
    const cacheKey = `${CACHE_KEYS.PNODE_LIST}:${JSON.stringify(query)}`;
    const cached = await getCache<unknown>(cacheKey);
    if (cached) {
      return cached;
    }
    
    // Build where conditions
    const conditions = [];
    
    if (query.search) {
      // Search by pubkey (partial match)
      conditions.push(like(pnodes.pubkey, `%${query.search}%`));
    }
    
    if (query.version) {
      conditions.push(eq(pnodes.version, query.version));
    }
    
    if (query.is_public !== undefined) {
      conditions.push(eq(pnodes.isPublic, query.is_public === 'true'));
    }
    
    // Build order by
    const orderColumn = {
      storage_committed: pnodes.storageCommitted,
      storage_used: pnodes.storageUsed,
      uptime: pnodes.uptimeSeconds,
      last_observed: pnodes.lastObservedAt,
      observation_count: pnodes.observationCount,
    }[query.sort] || pnodes.storageCommitted;
    
    const orderDirection = query.order === 'asc' ? asc : desc;
    
    // Execute query
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    
    const [data, countResult] = await Promise.all([
      db.select()
        .from(pnodes)
        .where(whereClause)
        .orderBy(orderDirection(orderColumn))
        .limit(query.limit)
        .offset(query.offset),
      db.select({ count: sql<number>`count(*)` })
        .from(pnodes)
        .where(whereClause),
    ]);
    
    const total = countResult[0]?.count || 0;
    
    // Format response
    const formattedData = data.map((node, index) => ({
      rank: query.offset + index + 1,
      pubkey: node.pubkey,
      address: node.address,
      version: node.version,
      storage_committed: node.storageCommitted,
      storage_committed_formatted: formatBytes(node.storageCommitted),
      storage_used: node.storageUsed,
      storage_used_formatted: formatBytes(node.storageUsed),
      storage_usage_percent: node.storageUsagePercent,
      uptime_seconds: node.uptimeSeconds,
      uptime_formatted: formatUptime(node.uptimeSeconds),
      is_public: node.isPublic,
      rpc_port: node.rpcPort,
      // Geo data
      country: node.country,
      city: node.city,
      region: node.region,
      latitude: node.latitude,
      longitude: node.longitude,
      country_flag: node.countryFlag,
      // Observation tracking
      first_observed_at: node.firstObservedAt,
      last_observed_at: node.lastObservedAt,
      observation_count: node.observationCount,
    }));
    
    const result = {
      data: formattedData,
      pagination: {
        total,
        limit: query.limit,
        offset: query.offset,
        hasMore: query.offset + data.length < total,
      },
    };
    
    await setCache(cacheKey, result, CACHE_TTL.SHORT);
    return result;
  });
  
  /**
   * GET /api/pnodes/search/:query - Quick search by pubkey
   */
  fastify.get('/search/:query', async (request, reply) => {
    const { query: searchQuery } = request.params as { query: string };
    
    if (!searchQuery || searchQuery.length < 3) {
      return reply.status(400).send({ error: 'Search query must be at least 3 characters' });
    }
    
    const results = await db.select()
      .from(pnodes)
      .where(like(pnodes.pubkey, `%${searchQuery}%`))
      .orderBy(desc(pnodes.storageCommitted))
      .limit(20);
    
    return {
      query: searchQuery,
      count: results.length,
      results: results.map(node => ({
        pubkey: node.pubkey,
        address: node.address,
        version: node.version,
        storage_committed_gb: Math.round((node.storageCommitted || 0) / 1e9),
        uptime_days: Math.round((node.uptimeSeconds || 0) / 86400 * 10) / 10,
        last_observed_at: node.lastObservedAt,
      })),
    };
  });
  
  /**
   * GET /api/pnodes/ranking - Get top pNodes by storage committed
   */
  fastify.get('/ranking', async (request, _reply) => {
    const query = rankingQuerySchema.parse(request.query);
    
    const cacheKey = `${CACHE_KEYS.PNODE_LIST}:ranking:${query.sort}:${query.limit}`;
    const cached = await getCache<unknown>(cacheKey);
    if (cached) {
      return cached;
    }
    
    const orderColumn = {
      storage_committed: pnodes.storageCommitted,
      storage_used: pnodes.storageUsed,
      uptime: pnodes.uptimeSeconds,
      observation_count: pnodes.observationCount,
    }[query.sort] || pnodes.storageCommitted;
    
    const data = await db.select()
      .from(pnodes)
      .orderBy(desc(orderColumn))
      .limit(query.limit);
    
    const result = {
      sort_by: query.sort,
      count: data.length,
      ranking: data.map((node, index) => ({
        rank: index + 1,
        pubkey: node.pubkey,
        address: node.address,
        version: node.version,
        storage_committed: node.storageCommitted,
        storage_committed_gb: Math.round((node.storageCommitted || 0) / 1e9),
        storage_used: node.storageUsed,
        storage_used_formatted: formatBytes(node.storageUsed),
        uptime_seconds: node.uptimeSeconds,
        uptime_days: Math.round((node.uptimeSeconds || 0) / 86400 * 10) / 10,
        is_public: node.isPublic,
        observation_count: node.observationCount,
        last_observed_at: node.lastObservedAt,
        // Geo data
        country: node.country,
        city: node.city,
        country_flag: node.countryFlag,
      })),
    };
    
    await setCache(cacheKey, result, CACHE_TTL.SHORT);
    return result;
  });
  
  /**
   * GET /api/pnodes/:pubkey - Get single pNode by pubkey (exact match)
   */
  fastify.get('/:pubkey', async (request, reply) => {
    const { pubkey } = request.params as { pubkey: string };
    
    const [node] = await db.select()
      .from(pnodes)
      .where(eq(pnodes.pubkey, pubkey))
      .limit(1);
    
    if (!node) {
      return reply.status(404).send({ error: 'pNode not found' });
    }
    
    // Get all nodes to compute badges
    const allNodes = await db.select().from(pnodes);
    const badges = getNodeBadges(node, allNodes);
    
    return {
      pubkey: node.pubkey,
      address: node.address,
      version: node.version,
      storage_committed: node.storageCommitted,
      storage_committed_formatted: formatBytes(node.storageCommitted),
      storage_used: node.storageUsed,
      storage_used_formatted: formatBytes(node.storageUsed),
      storage_usage_percent: node.storageUsagePercent,
      uptime_seconds: node.uptimeSeconds,
      uptime_formatted: formatUptime(node.uptimeSeconds),
      is_public: node.isPublic,
      rpc_port: node.rpcPort,
      // Geo data
      country: node.country,
      city: node.city,
      region: node.region,
      latitude: node.latitude,
      longitude: node.longitude,
      country_flag: node.countryFlag,
      // Observation tracking
      first_observed_at: node.firstObservedAt,
      last_observed_at: node.lastObservedAt,
      observation_count: node.observationCount,
      // Badges
      badges,
    };
  });
  
  /**
   * GET /api/pnodes/:pubkey/history - Get observation history for a pNode
   */
  fastify.get('/:pubkey/history', async (request, reply) => {
    const { pubkey } = request.params as { pubkey: string };
    const query = historyQuerySchema.parse(request.query);
    
    // Find the pNode
    const [node] = await db.select()
      .from(pnodes)
      .where(eq(pnodes.pubkey, pubkey))
      .limit(1);
    
    if (!node) {
      return reply.status(404).send({ error: 'pNode not found' });
    }
    
    // Calculate time range
    const now = new Date();
    const periodMs = {
      '24h': 24 * 60 * 60 * 1000,
      '7d': 7 * 24 * 60 * 60 * 1000,
      '30d': 30 * 24 * 60 * 60 * 1000,
      '90d': 90 * 24 * 60 * 60 * 1000,
    }[query.period];
    const startTime = new Date(now.getTime() - periodMs);
    
    // Get observations
    const observations = await db.select({
      observedAt: pnodeObservations.observedAt,
      version: pnodeObservations.version,
      storageCommitted: pnodeObservations.storageCommitted,
      storageUsed: pnodeObservations.storageUsed,
      uptimeSeconds: pnodeObservations.uptimeSeconds,
      isPublic: pnodeObservations.isPublic,
      snapshotId: pnodeObservations.snapshotId,
    })
      .from(pnodeObservations)
      .where(and(
        eq(pnodeObservations.pnodeId, node.id),
        gte(pnodeObservations.observedAt, startTime),
      ))
      .orderBy(desc(pnodeObservations.observedAt))
      .limit(query.limit);
    
    return {
      pubkey: node.pubkey,
      period: query.period,
      observation_count: observations.length,
      first_observed_at: node.firstObservedAt,
      last_observed_at: node.lastObservedAt,
      history: observations.map(obs => ({
        observed_at: obs.observedAt,
        version: obs.version,
        storage_committed_gb: Math.round((obs.storageCommitted || 0) / 1e9),
        storage_used: obs.storageUsed,
        uptime_days: Math.round((obs.uptimeSeconds || 0) / 86400 * 10) / 10,
        is_public: obs.isPublic,
      })),
    };
  });
  
  /**
   * POST /api/pnodes/snapshot - Manually trigger a snapshot
   */
  fastify.post('/snapshot', async (_request, _reply) => {
    await triggerSnapshot();
    return { message: 'Snapshot triggered', timestamp: new Date().toISOString() };
  });
  
  /**
   * GET /api/pnodes/versions - Get version distribution
   */
  fastify.get('/stats/versions', async (_request, _reply) => {
    const cacheKey = `${CACHE_KEYS.NETWORK_STATS}:versions`;
    const cached = await getCache<unknown>(cacheKey);
    if (cached) {
      return cached;
    }
    
    const versionCounts = await db.select({
      version: pnodes.version,
      count: sql<number>`count(*)`,
    })
      .from(pnodes)
      .groupBy(pnodes.version)
      .orderBy(desc(sql`count(*)`));
    
    const total = versionCounts.reduce((sum, v) => sum + Number(v.count), 0);
    
    const result = {
      total_pnodes: total,
      versions: versionCounts.map(v => ({
        version: v.version || 'unknown',
        count: Number(v.count),
        percentage: Math.round((Number(v.count) / total) * 1000) / 10,
      })),
    };
    
    await setCache(cacheKey, result, CACHE_TTL.MEDIUM);
    return result;
  });
  
  /**
   * GET /api/pnodes/health - Get network health metrics
   */
  fastify.get('/health', async (_request, _reply) => {
    const cacheKey = `${CACHE_KEYS.NETWORK_STATS}:health`;
    const cached = await getCache<unknown>(cacheKey);
    if (cached) {
      return cached;
    }
    
    const allNodes = await db.select().from(pnodes);
    const metrics = calculateHealthMetrics(allNodes);
    
    const result = {
      ...metrics,
      status_color: getHealthColor(metrics.overallScore),
      status_label: getHealthLabel(metrics.overallScore),
      timestamp: new Date().toISOString(),
    };
    
    await setCache(cacheKey, result, CACHE_TTL.SHORT);
    return result;
  });
  
  /**
   * GET /api/pnodes/ranked - Get pNodes with calculated scores and ranking
   */
  fastify.get('/ranked', async (request, _reply) => {
    const query = rankingQuerySchema.parse(request.query);
    
    const cacheKey = `${CACHE_KEYS.PNODE_LIST}:ranked:${query.limit}`;
    const cached = await getCache<unknown>(cacheKey);
    if (cached) {
      return cached;
    }
    
    const allNodes = await db.select().from(pnodes);
    const rankedNodes = calculateNodeRanking(allNodes);
    
    const result = {
      count: rankedNodes.length,
      ranking: rankedNodes.slice(0, query.limit).map(node => ({
        rank: node.rank,
        pubkey: node.pubkey,
        address: node.address,
        version: node.version,
        score: node.score,
        score_color: getScoreBadgeColor(node.score),
        rank_color: getRankBadgeColor(node.rank),
        // Score breakdown
        version_score: node.versionScore,
        geo_score: node.geoScore,
        stability_score: node.stabilityScore,
        storage_score: node.storageScore,
        // Raw data
        storage_committed_gb: Math.round((node.storageCommitted || 0) / 1e9),
        uptime_days: Math.round((node.uptimeSeconds || 0) / 86400 * 10) / 10,
        // Geo
        country: node.country,
        city: node.city,
        country_flag: node.countryFlag,
      })),
      timestamp: new Date().toISOString(),
    };
    
    await setCache(cacheKey, result, CACHE_TTL.SHORT);
    return result;
  });
  
  /**
   * GET /api/pnodes/geographic - Get geographic distribution
   */
  fastify.get('/geographic', async (_request, _reply) => {
    const cacheKey = `${CACHE_KEYS.NETWORK_STATS}:geographic`;
    const cached = await getCache<unknown>(cacheKey);
    if (cached) {
      return cached;
    }
    
    const allNodes = await db.select({
      country: pnodes.country,
      countryFlag: pnodes.countryFlag,
      latitude: pnodes.latitude,
      longitude: pnodes.longitude,
    }).from(pnodes);
    
    const distribution = getGeographicDistribution(allNodes);
    
    // Get node locations for map
    const locations = allNodes
      .filter(n => n.latitude && n.longitude)
      .map(n => ({
        lat: n.latitude,
        lng: n.longitude,
        country: n.country,
      }));
    
    const result = {
      total_countries: Object.keys(distribution).length,
      distribution: Object.entries(distribution)
        .map(([country, data]) => ({
          country,
          count: data.count,
          flag: data.flag,
        }))
        .sort((a, b) => b.count - a.count),
      locations,
      timestamp: new Date().toISOString(),
    };
    
    await setCache(cacheKey, result, CACHE_TTL.MEDIUM);
    return result;
  });
  
  /**
   * GET /api/pnodes/:pubkey/badges - Get badges for a specific pNode
   */
  fastify.get('/:pubkey/badges', async (request, reply) => {
    const { pubkey } = request.params as { pubkey: string };
    
    const [node] = await db.select()
      .from(pnodes)
      .where(eq(pnodes.pubkey, pubkey))
      .limit(1);
    
    if (!node) {
      return reply.status(404).send({ error: 'pNode not found' });
    }
    
    // Get all nodes for badge calculation
    const allNodes = await db.select().from(pnodes);
    const badges = getNodeBadges(node, allNodes);
    
    // Get persisted badges from DB
    const dbBadges = await db.select()
      .from(nodeBadges)
      .where(and(
        eq(nodeBadges.pnodeId, node.id),
        eq(nodeBadges.isActive, true),
      ))
      .orderBy(desc(nodeBadges.earnedAt));
    
    return {
      pubkey: node.pubkey,
      current_badges: badges,
      persisted_badges: dbBadges.map(b => ({
        type: b.badgeType,
        name: b.badgeName,
        description: b.badgeDescription,
        earned_at: b.earnedAt,
      })),
    };
  });
  
  /**
   * GET /api/pnodes/badges/all - Get all available badge types
   */
  fastify.get('/badges/all', async (_request, _reply) => {
    const badgeTypes = Object.entries(BADGE_DEFINITIONS).map(([type, def]) => ({
      type,
      ...def,
    }));
    
    return {
      badge_types: badgeTypes,
    };
  });
  
  /**
   * GET /api/pnodes/badges/leaders - Get nodes with most badges
   */
  fastify.get('/badges/leaders', async (_request, _reply) => {
    const cacheKey = `${CACHE_KEYS.PNODE_LIST}:badge-leaders`;
    const cached = await getCache<unknown>(cacheKey);
    if (cached) {
      return cached;
    }
    
    const allNodes = await db.select().from(pnodes);
    
    // Calculate badges for each node
    const nodesWithBadges = allNodes.map(node => ({
      node,
      badges: getNodeBadges(node, allNodes),
    }))
      .filter(n => n.badges.length > 0)
      .sort((a, b) => b.badges.length - a.badges.length)
      .slice(0, 20);
    
    const result = {
      count: nodesWithBadges.length,
      leaders: nodesWithBadges.map(({ node, badges }) => ({
        pubkey: node.pubkey,
        address: node.address,
        version: node.version,
        badge_count: badges.length,
        badges: badges,
        country: node.country,
        country_flag: node.countryFlag,
      })),
      timestamp: new Date().toISOString(),
    };
    
    await setCache(cacheKey, result, CACHE_TTL.MEDIUM);
    return result;
  });
}
