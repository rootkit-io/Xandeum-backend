/**
 * Analytics Routes
 * 
 * Enhanced analytics endpoints for charts and visualizations
 */

import { FastifyInstance } from 'fastify';
import { sql } from 'drizzle-orm';
import { db, pnodes } from '../db/index.js';
import { getCache, setCache, CACHE_TTL } from '../cache/redis.js';
import { scoringService } from '../services/scoring.service.js';
import { anomalyService } from '../services/anomaly.service.js';
import { getPoolStats, getCircuitBreakerStats, getHostHealthStatuses, resetHostCircuit, resetAllCircuits } from '../jobs/collector.js';
import type { GeoDistribution } from '../prpc/types.js';

/**
 * Parse period string to SQL interval
 */
function periodToInterval(period: string): string {
  const match = period.match(/^(\d+)([hdwm])$/);
  if (!match) return '24 hours';
  
  const value = match[1];
  const unit = match[2];
  
  switch (unit) {
    case 'h': return `${value} hours`;
    case 'd': return `${value} days`;
    case 'w': return `${parseInt(value ?? '1', 10) * 7} days`;
    case 'm': return `${parseInt(value ?? '1', 10) * 30} days`;
    default: return '24 hours';
  }
}

// intervalToBucket can be used for more granular time bucketing in the future
// Currently unused but kept for reference

export default async function analyticsRoutes(fastify: FastifyInstance) {
  /**
   * GET /api/analytics/chart/uptime
   * Get uptime chart data
   */
  fastify.get<{
    Querystring: { period?: string; interval?: string }
  }>('/chart/uptime', async (request, _reply) => {
    const period = request.query.period || '7d';
    const interval = request.query.interval || '1h';
    
    const cacheKey = `analytics:uptime:${period}:${interval}`;
    const cached = await getCache(cacheKey);
    if (cached) return cached;

    const sqlInterval = periodToInterval(period);
    // bucket could be used for more granular bucketing
    // const bucket = intervalToBucket(interval);

    const result = await db.execute(sql`
      SELECT 
        date_trunc('hour', recorded_at) as timestamp,
        AVG(uptime_seconds) / 3600 as avg_uptime_hours,
        COUNT(DISTINCT pnode_id) as node_count
      FROM pnode_stats
      WHERE recorded_at >= NOW() - INTERVAL '${sql.raw(sqlInterval)}'
      GROUP BY date_trunc('hour', recorded_at)
      ORDER BY timestamp ASC
    `);

    const data = {
      period,
      interval,
      dataPoints: result,
    };

    await setCache(cacheKey, data, CACHE_TTL.SHORT);
    return data;
  });

  /**
   * GET /api/analytics/chart/storage
   * Get storage usage chart data
   */
  fastify.get<{
    Querystring: { period?: string; interval?: string }
  }>('/chart/storage', async (request, _reply) => {
    const period = request.query.period || '30d';
    const interval = request.query.interval || '1d';
    
    const cacheKey = `analytics:storage:${period}:${interval}`;
    const cached = await getCache(cacheKey);
    if (cached) return cached;

    const sqlInterval = periodToInterval(period);

    const result = await db.execute(sql`
      SELECT 
        date_trunc('day', recorded_at) as timestamp,
        SUM(total_storage) / 1024 as total_storage_tb,
        SUM(used_storage) / 1024 as used_storage_tb,
        AVG(CASE WHEN total_storage > 0 
          THEN (used_storage / total_storage) * 100 
          ELSE 0 
        END) as avg_usage_percent
      FROM pnode_stats
      WHERE recorded_at >= NOW() - INTERVAL '${sql.raw(sqlInterval)}'
      GROUP BY date_trunc('day', recorded_at)
      ORDER BY timestamp ASC
    `);

    const data = {
      period,
      interval,
      dataPoints: result,
    };

    await setCache(cacheKey, data, CACHE_TTL.SHORT);
    return data;
  });

  /**
   * GET /api/analytics/chart/performance
   * Get performance metrics chart data
   */
  fastify.get<{
    Querystring: { period?: string; interval?: string }
  }>('/chart/performance', async (request, _reply) => {
    const period = request.query.period || '24h';
    const interval = request.query.interval || '15m';
    
    const cacheKey = `analytics:performance:${period}:${interval}`;
    const cached = await getCache(cacheKey);
    if (cached) return cached;

    const sqlInterval = periodToInterval(period);

    const result = await db.execute(sql`
      SELECT 
        date_trunc('hour', recorded_at) as timestamp,
        AVG(cpu_usage) as avg_cpu,
        AVG(memory_usage) as avg_memory,
        AVG(disk_usage) as avg_disk,
        COUNT(DISTINCT pnode_id) as node_count
      FROM pnode_stats
      WHERE recorded_at >= NOW() - INTERVAL '${sql.raw(sqlInterval)}'
      GROUP BY date_trunc('hour', recorded_at)
      ORDER BY timestamp ASC
    `);

    const data = {
      period,
      interval,
      dataPoints: result,
    };

    await setCache(cacheKey, data, CACHE_TTL.SHORT);
    return data;
  });

  /**
   * GET /api/analytics/geographic
   * Get geographic distribution of pNodes
   */
  fastify.get('/geographic', async (_request, _reply) => {
    const cacheKey = 'analytics:geographic';
    const cached = await getCache<{
      distribution: GeoDistribution[];
      nodes: Array<{
        id: string;
        ipAddress: string | null;
        country: string | null;
        city: string | null;
        latitude: number | null;
        longitude: number | null;
        status: string;
      }>;
    }>(cacheKey);
    if (cached) return cached;

    // Get all pNodes with location data
    const nodesWithLocation = await db
      .select({
        id: pnodes.id,
        ipAddress: pnodes.ipAddress,
        country: pnodes.country,
        city: pnodes.city,
        latitude: pnodes.latitude,
        longitude: pnodes.longitude,
        status: pnodes.status,
      })
      .from(pnodes)
      .where(sql`${pnodes.country} IS NOT NULL`);

    // Calculate distribution
    const countryMap = new Map<string, number>();
    for (const node of nodesWithLocation) {
      if (node.country) {
        countryMap.set(node.country, (countryMap.get(node.country) || 0) + 1);
      }
    }

    const total = nodesWithLocation.length;
    const distribution: GeoDistribution[] = [];
    
    for (const [country, count] of countryMap) {
      distribution.push({
        country,
        countryCode: '', // Would need lookup
        count,
        percentage: Math.round((count / total) * 1000) / 10,
      });
    }

    distribution.sort((a, b) => b.count - a.count);

    const data = {
      distribution,
      nodes: nodesWithLocation,
      totalNodes: total,
      countriesCount: distribution.length,
    };

    await setCache(cacheKey, data, CACHE_TTL.MEDIUM);
    return data;
  });

  /**
   * GET /api/analytics/health-distribution
   * Get health score distribution
   */
  fastify.get('/health-distribution', async (_request, _reply) => {
    const cacheKey = 'analytics:health-distribution';
    const cached = await getCache(cacheKey);
    if (cached) return cached;

    const distribution = await scoringService.getScoreDistribution();

    // Get score ranges
    const scoreRanges = await db.execute(sql`
      SELECT 
        CASE 
          WHEN health_score >= 90 THEN '90-100'
          WHEN health_score >= 80 THEN '80-89'
          WHEN health_score >= 70 THEN '70-79'
          WHEN health_score >= 60 THEN '60-69'
          WHEN health_score >= 50 THEN '50-59'
          WHEN health_score >= 40 THEN '40-49'
          ELSE '0-39'
        END as range,
        COUNT(*) as count
      FROM pnodes
      WHERE health_score IS NOT NULL
      GROUP BY range
      ORDER BY range DESC
    `);

    const data = {
      ...distribution,
      ranges: scoreRanges,
    };

    await setCache(cacheKey, data, CACHE_TTL.SHORT);
    return data;
  });

  /**
   * GET /api/analytics/anomalies
   * Get recent anomalies
   */
  fastify.get<{
    Querystring: { limit?: number; active_only?: boolean }
  }>('/anomalies', async (request, _reply) => {
    const limit = request.query.limit || 50;
    const activeOnly = request.query.active_only ?? false;

    const anomalies = activeOnly
      ? anomalyService.getActiveAnomalies()
      : anomalyService.getRecentAnomalies(limit);

    const stats = anomalyService.getStats();

    return {
      anomalies,
      stats,
    };
  });

  /**
   * POST /api/analytics/anomalies/:id/resolve
   * Resolve an anomaly
   */
  fastify.post<{
    Params: { id: string }
  }>('/anomalies/:id/resolve', async (request, reply) => {
    const { id } = request.params;
    const resolved = anomalyService.resolveAnomaly(id);

    if (!resolved) {
      return reply.status(404).send({ error: 'Anomaly not found' });
    }

    return { success: true, id };
  });

  /**
   * GET /api/analytics/connection-health
   * Get connection pool and circuit breaker health
   */
  fastify.get('/connection-health', async (_request, _reply) => {
    const poolStats = getPoolStats();
    const circuitStats = getCircuitBreakerStats();
    const hostHealth = getHostHealthStatuses();

    return {
      pool: poolStats,
      circuitBreakers: circuitStats,
      hosts: hostHealth,
    };
  });

  /**
   * POST /api/analytics/connection-health/reset
   * Reset circuit breakers
   */
  fastify.post<{
    Body: { host?: string; port?: number }
  }>('/connection-health/reset', async (request, _reply) => {
    const { host, port } = request.body || {};

    if (host && port) {
      resetHostCircuit(host, port);
      return { success: true, message: `Reset circuit for ${host}:${port}` };
    }

    resetAllCircuits();
    return { success: true, message: 'Reset all circuit breakers' };
  });

  /**
   * GET /api/analytics/network-overview
   * Get comprehensive network overview
   */
  fastify.get('/network-overview', async (_request, _reply) => {
    const cacheKey = 'analytics:network-overview';
    const cached = await getCache(cacheKey);
    if (cached) return cached;

    // Get node counts
    const nodeCounts = await db.execute(sql`
      SELECT 
        COUNT(*) FILTER (WHERE status = 'online') as online,
        COUNT(*) FILTER (WHERE status = 'offline') as offline,
        COUNT(*) FILTER (WHERE status = 'unknown') as unknown,
        COUNT(*) as total
      FROM pnodes
    `);

    // Get storage totals
    const storageTotals = await db.execute(sql`
      SELECT 
        SUM(total_storage) as total_storage_gb,
        SUM(used_storage) as used_storage_gb
      FROM pnode_stats
      WHERE recorded_at = (
        SELECT MAX(recorded_at) FROM pnode_stats
      )
    `);

    // Get average health score
    const healthStats = await db.execute(sql`
      SELECT 
        AVG(health_score) as avg_health_score,
        AVG(uptime_percentage) as avg_uptime
      FROM pnodes
      WHERE health_score IS NOT NULL
    `);

    // Get top countries
    const topCountries = await db.execute(sql`
      SELECT country, COUNT(*) as count
      FROM pnodes
      WHERE country IS NOT NULL AND country != ''
      GROUP BY country
      ORDER BY count DESC
      LIMIT 10
    `);

    // Get recent anomalies
    const recentAnomalies = anomalyService.getRecentAnomalies(5);

    const nodeCountsRow = nodeCounts[0] as { online: number; offline: number; unknown: number; total: number } | undefined;
    const storageTotalsRow = storageTotals[0] as { total_storage_gb: number | null; used_storage_gb: number | null } | undefined;
    const healthStatsRow = healthStats[0] as { avg_health_score: number | null; avg_uptime: number | null } | undefined;

    const data = {
      nodes: {
        online: Number(nodeCountsRow?.online ?? 0),
        offline: Number(nodeCountsRow?.offline ?? 0),
        unknown: Number(nodeCountsRow?.unknown ?? 0),
        total: Number(nodeCountsRow?.total ?? 0),
      },
      storage: {
        totalGB: Math.round(Number(storageTotalsRow?.total_storage_gb ?? 0)),
        usedGB: Math.round(Number(storageTotalsRow?.used_storage_gb ?? 0)),
        usagePercent: storageTotalsRow?.total_storage_gb && storageTotalsRow.total_storage_gb > 0
          ? Math.round((Number(storageTotalsRow.used_storage_gb ?? 0) / Number(storageTotalsRow.total_storage_gb)) * 100)
          : 0,
      },
      health: {
        avgScore: Math.round(Number(healthStatsRow?.avg_health_score ?? 0)),
        avgUptime: Math.round(Number(healthStatsRow?.avg_uptime ?? 0) * 10) / 10,
      },
      topCountries,
      recentAnomalies,
      connectionHealth: {
        pool: getPoolStats(),
        circuits: getCircuitBreakerStats(),
      },
      lastUpdated: new Date().toISOString(),
    };

    await setCache(cacheKey, data, CACHE_TTL.SHORT);
    return data;
  });
}
