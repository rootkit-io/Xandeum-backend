import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { statsService } from '../services/stats.service.js';

// Request schemas
const trendsQuerySchema = z.object({
  period: z.enum(['24h', '7d', '30d']).default('24h'),
});

const topPNodesQuerySchema = z.object({
  metric: z.enum(['storage', 'uptime', 'peers', 'requests']).default('storage'),
  limit: z.coerce.number().min(1).max(50).default(10),
});

const periodQuerySchema = z.object({
  from: z.string().datetime(),
  to: z.string().datetime(),
});

const recentEventsQuerySchema = z.object({
  limit: z.coerce.number().min(1).max(100).default(50),
});

export const statsRoutes: FastifyPluginAsync = async (app) => {
  // GET /api/stats/network - Get current network-wide statistics
  app.get('/network', async (_request, reply) => {
    const stats = await statsService.getNetworkStats();
    return reply.send(stats);
  });

  // GET /api/stats/trends - Get historical trends
  app.get('/trends', async (request, reply) => {
    const { period } = trendsQuerySchema.parse(request.query);
    const trends = await statsService.getNetworkTrends(period);
    return reply.send(trends);
  });

  // GET /api/stats/period - Get aggregated stats for a time range
  app.get('/period', async (request, reply) => {
    const { from, to } = periodQuerySchema.parse(request.query);

    const stats = await statsService.getStatsForPeriod({
      from: new Date(from),
      to: new Date(to),
    });

    return reply.send({
      from,
      to,
      stats,
    });
  });

  // GET /api/stats/events - Get recent events across all pNodes
  app.get('/events', async (request, reply) => {
    const { limit } = recentEventsQuerySchema.parse(request.query);
    const events = await statsService.getRecentEvents(limit);
    return reply.send({
      events,
      count: events.length,
    });
  });

  // GET /api/stats/versions - Get version distribution
  app.get('/versions', async (_request, reply) => {
    const distribution = await statsService.getVersionDistribution();
    return reply.send({
      distribution,
      total: distribution.reduce((sum, v) => sum + v.count, 0),
    });
  });

  // GET /api/stats/top - Get top pNodes by metric
  app.get('/top', async (request, reply) => {
    const { metric, limit } = topPNodesQuerySchema.parse(request.query);
    const topPNodes = await statsService.getTopPNodes(metric, limit);
    return reply.send({
      metric,
      pnodes: topPNodes,
      count: topPNodes.length,
    });
  });

  // GET /api/stats/summary - Get a comprehensive summary
  app.get('/summary', async (_request, reply) => {
    const [networkStats, versionDistribution, recentEvents] = await Promise.all([
      statsService.getNetworkStats(),
      statsService.getVersionDistribution(),
      statsService.getRecentEvents(10),
    ]);

    return reply.send({
      network: networkStats,
      versions: versionDistribution,
      recentEvents: recentEvents.map((e) => ({
        type: e.event.eventType,
        pnodePubkey: e.pnode?.pubkey ?? 'unknown',
        occurredAt: e.event.occurredAt,
      })),
    });
  });
};

