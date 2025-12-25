import { sql, desc, gte, lte, and } from 'drizzle-orm';
import { db, pnodes, pnodeStats, pnodeEvents } from '../db/index.js';
import { getCache, setCache, CACHE_KEYS, CACHE_TTL } from '../cache/redis.js';

export interface NetworkStats {
  totalPNodes: number;
  onlinePNodes: number;
  offlinePNodes: number;
  unknownPNodes: number;
  totalStorage: number;      // in GB
  usedStorage: number;       // in GB
  averageCpuUsage: number;
  averageMemoryUsage: number;
  averagePeersCount: number;
  totalFilesCount: number;
  lastUpdated: string;
}

export interface TrendDataPoint {
  timestamp: string;
  value: number;
}

export interface NetworkTrends {
  pnodeCount: TrendDataPoint[];
  onlineCount: TrendDataPoint[];
  storageUsage: TrendDataPoint[];
  avgCpuUsage: TrendDataPoint[];
  avgMemoryUsage: TrendDataPoint[];
  period: string;
}

export interface TimeRange {
  from: Date;
  to: Date;
}

export class StatsService {
  /**
   * Get current network-wide statistics
   */
  async getNetworkStats(): Promise<NetworkStats> {
    const cached = await getCache<NetworkStats>(CACHE_KEYS.NETWORK_STATS);
    if (cached) return cached;

    // Get pNode counts by status
    const statusCounts = await db
      .select({
        status: pnodes.status,
        count: sql<number>`count(*)::int`,
      })
      .from(pnodes)
      .groupBy(pnodes.status);

    const statusMap = Object.fromEntries(statusCounts.map((s) => [s.status, s.count]));

    // Get aggregate stats from latest stats per pNode
    const latestStatsQuery = await db.execute(sql`
      WITH latest_stats AS (
        SELECT DISTINCT ON (pnode_id)
          pnode_id,
          cpu_usage,
          memory_usage,
          disk_usage,
          total_storage,
          used_storage,
          files_count,
          peers_count
        FROM pnode_stats
        ORDER BY pnode_id, recorded_at DESC
      )
      SELECT
        COALESCE(AVG(cpu_usage), 0) as avg_cpu,
        COALESCE(AVG(memory_usage), 0) as avg_memory,
        COALESCE(SUM(total_storage), 0) as total_storage,
        COALESCE(SUM(used_storage), 0) as used_storage,
        COALESCE(SUM(files_count), 0) as total_files,
        COALESCE(AVG(peers_count), 0) as avg_peers
      FROM latest_stats
    `);

    const aggStatsRow = latestStatsQuery[0];
    if (!aggStatsRow) {
      throw new Error('Failed to fetch aggregated stats');
    }
    const aggStats = aggStatsRow as {
      avg_cpu: number;
      avg_memory: number;
      total_storage: number;
      used_storage: number;
      total_files: number;
      avg_peers: number;
    };

    const stats: NetworkStats = {
      totalPNodes: Object.values(statusMap).reduce((a, b) => a + b, 0),
      onlinePNodes: statusMap['online'] ?? 0,
      offlinePNodes: statusMap['offline'] ?? 0,
      unknownPNodes: statusMap['unknown'] ?? 0,
      totalStorage: aggStats?.total_storage ?? 0,
      usedStorage: aggStats?.used_storage ?? 0,
      averageCpuUsage: aggStats?.avg_cpu ?? 0,
      averageMemoryUsage: aggStats?.avg_memory ?? 0,
      averagePeersCount: aggStats?.avg_peers ?? 0,
      totalFilesCount: aggStats?.total_files ?? 0,
      lastUpdated: new Date().toISOString(),
    };

    await setCache(CACHE_KEYS.NETWORK_STATS, stats, CACHE_TTL.SHORT);

    return stats;
  }

  /**
   * Get historical trends for the network
   */
  async getNetworkTrends(period: '24h' | '7d' | '30d' = '24h'): Promise<NetworkTrends> {
    const cacheKey = `${CACHE_KEYS.NETWORK_TRENDS}:${period}`;
    const cached = await getCache<NetworkTrends>(cacheKey);
    if (cached) return cached;

    const now = new Date();
    const from = new Date();
    let interval: string;

    switch (period) {
      case '24h':
        from.setHours(from.getHours() - 24);
        interval = '1 hour';
        break;
      case '7d':
        from.setDate(from.getDate() - 7);
        interval = '6 hours';
        break;
      case '30d':
        from.setDate(from.getDate() - 30);
        interval = '1 day';
        break;
    }

    // Get time-bucketed stats
    // Note: postgres library requires dates as ISO strings in raw SQL
    const fromStr = from.toISOString();
    const nowStr = now.toISOString();
    
    const trendQuery = await db.execute(sql`
      WITH time_buckets AS (
        SELECT
          date_trunc(${interval}, recorded_at) as bucket,
          COUNT(DISTINCT pnode_id) as pnode_count,
          AVG(cpu_usage) as avg_cpu,
          AVG(memory_usage) as avg_memory,
          SUM(used_storage) as total_storage
        FROM pnode_stats
        WHERE recorded_at >= ${fromStr}
          AND recorded_at <= ${nowStr}
        GROUP BY bucket
        ORDER BY bucket
      )
      SELECT * FROM time_buckets
    `);

    // Get online count trends from events
    const onlineQuery = await db.execute(sql`
      WITH time_buckets AS (
        SELECT
          date_trunc(${interval}, occurred_at) as bucket,
          SUM(CASE WHEN event_type = 'online' THEN 1 ELSE 0 END) -
          SUM(CASE WHEN event_type = 'offline' THEN 1 ELSE 0 END) as net_change
        FROM pnode_events
        WHERE occurred_at >= ${fromStr}
          AND occurred_at <= ${nowStr}
          AND event_type IN ('online', 'offline')
        GROUP BY bucket
        ORDER BY bucket
      )
      SELECT * FROM time_buckets
    `);

    const trends: NetworkTrends = {
      pnodeCount: [],
      onlineCount: [],
      storageUsage: [],
      avgCpuUsage: [],
      avgMemoryUsage: [],
      period,
    };

    // Transform query results to trend data
    for (const row of trendQuery as unknown as { bucket: Date; pnode_count: number; avg_cpu: number; avg_memory: number; total_storage: number }[]) {
      const timestamp = new Date(row.bucket).toISOString();
      trends.pnodeCount.push({ timestamp, value: row.pnode_count });
      trends.avgCpuUsage.push({ timestamp, value: row.avg_cpu ?? 0 });
      trends.avgMemoryUsage.push({ timestamp, value: row.avg_memory ?? 0 });
      trends.storageUsage.push({ timestamp, value: row.total_storage ?? 0 });
    }

    // Calculate running total for online count
    let runningOnline = 0;
    for (const row of onlineQuery as unknown as { bucket: Date; net_change: number }[]) {
      runningOnline += row.net_change;
      trends.onlineCount.push({
        timestamp: new Date(row.bucket).toISOString(),
        value: Math.max(0, runningOnline),
      });
    }

    await setCache(cacheKey, trends, CACHE_TTL.MEDIUM);

    return trends;
  }

  /**
   * Get aggregated stats for a time range
   */
  async getStatsForPeriod(timeRange: TimeRange) {
    const { from, to } = timeRange;

    const result = await db
      .select({
        avgCpu: sql<number>`AVG(${pnodeStats.cpuUsage})`,
        avgMemory: sql<number>`AVG(${pnodeStats.memoryUsage})`,
        avgDisk: sql<number>`AVG(${pnodeStats.diskUsage})`,
        maxStorage: sql<number>`MAX(${pnodeStats.totalStorage})`,
        avgPeers: sql<number>`AVG(${pnodeStats.peersCount})`,
        totalRecords: sql<number>`COUNT(*)::int`,
      })
      .from(pnodeStats)
      .where(and(gte(pnodeStats.recordedAt, from), lte(pnodeStats.recordedAt, to)));

    return result[0];
  }

  /**
   * Get recent events across all pNodes
   */
  async getRecentEvents(limit: number = 50) {
    const events = await db
      .select({
        event: pnodeEvents,
        pnode: {
          id: pnodes.id,
          pubkey: pnodes.pubkey,
          ipAddress: pnodes.ipAddress,
        },
      })
      .from(pnodeEvents)
      .leftJoin(pnodes, sql`${pnodeEvents.pnodeId} = ${pnodes.id}`)
      .orderBy(desc(pnodeEvents.occurredAt))
      .limit(limit);

    return events;
  }

  /**
   * Get version distribution
   */
  async getVersionDistribution() {
    const result = await db
      .select({
        version: pnodes.version,
        count: sql<number>`COUNT(*)::int`,
      })
      .from(pnodes)
      .where(sql`${pnodes.version} IS NOT NULL`)
      .groupBy(pnodes.version)
      .orderBy(desc(sql`COUNT(*)`));

    return result;
  }

  /**
   * Get top pNodes by various metrics
   */
  async getTopPNodes(
    metric: 'storage' | 'uptime' | 'peers' | 'requests',
    limit: number = 10
  ) {
    let orderByColumn;
    switch (metric) {
      case 'storage':
        orderByColumn = pnodeStats.usedStorage;
        break;
      case 'uptime':
        orderByColumn = pnodeStats.uptimeSeconds;
        break;
      case 'peers':
        orderByColumn = pnodeStats.peersCount;
        break;
      case 'requests':
        orderByColumn = pnodeStats.requestsHandled;
        break;
    }

    const result = await db.execute(sql`
      WITH latest_stats AS (
        SELECT DISTINCT ON (pnode_id)
          pnode_id,
          ${orderByColumn} as metric_value,
          recorded_at
        FROM pnode_stats
        ORDER BY pnode_id, recorded_at DESC
      )
      SELECT
        p.id,
        p.pubkey,
        p.ip_address,
        p.version,
        p.status,
        ls.metric_value
      FROM latest_stats ls
      JOIN pnodes p ON p.id = ls.pnode_id
      ORDER BY ls.metric_value DESC NULLS LAST
      LIMIT ${limit}
    `);

    return result;
  }
}

export const statsService = new StatsService();

