import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { creditsService } from '../services/credits.service.js';
import { pnodeService } from '../services/pnode.service.js';

// Request schemas
const paginationSchema = z.object({
  limit: z.coerce.number().min(1).max(100).default(50),
  offset: z.coerce.number().min(0).default(0),
});

const idParamSchema = z.object({
  id: z.string().uuid(),
});

const historyQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  limit: z.coerce.number().min(1).max(500).default(100),
});

const topMoversSchema = z.object({
  limit: z.coerce.number().min(1).max(50).default(10),
});

export const leaderboardRoutes: FastifyPluginAsync = async (app) => {
  // GET /api/leaderboard - Get credits leaderboard
  app.get('/', async (request, reply) => {
    const { limit, offset } = paginationSchema.parse(request.query);
    const result = await creditsService.getLeaderboard({ limit, offset });

    return reply.send({
      leaderboard: result.entries,
      total: result.total,
      limit,
      offset,
      hasMore: offset + result.entries.length < result.total,
    });
  });

  // GET /api/leaderboard/stats - Get network credits statistics
  app.get('/stats', async (_request, reply) => {
    const stats = await creditsService.getCreditsStats();
    return reply.send(stats);
  });

  // GET /api/leaderboard/movers - Get top gainers and losers
  app.get('/movers', async (request, reply) => {
    const { limit } = topMoversSchema.parse(request.query);
    const movers = await creditsService.getTopMovers(limit);
    return reply.send(movers);
  });

  // GET /api/leaderboard/:id/history - Get credits history for a pNode
  app.get('/:id/history', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const query = historyQuerySchema.parse(request.query);

    const pnode = await pnodeService.getPNodeById(id);
    if (!pnode) {
      return reply.status(404).send({ error: 'pNode not found' });
    }

    const history = await creditsService.getCreditsHistory(id, {
      from: query.from ? new Date(query.from) : undefined,
      to: query.to ? new Date(query.to) : undefined,
      limit: query.limit,
    });

    return reply.send({
      pnodeId: id,
      pubkey: pnode.pubkey,
      currentCredits: pnode.credits,
      currentRank: pnode.creditsRank,
      history,
      count: history.length,
    });
  });

  // POST /api/leaderboard/sync - Manually trigger credits sync
  app.post('/sync', async (_request, reply) => {
    const result = await creditsService.syncCredits();
    return reply.send({
      message: 'Credits sync completed',
      updated: result.updated,
      new: result.new,
    });
  });

  // GET /api/leaderboard/uptime - Get pNodes sorted by uptime
  app.get('/uptime', async (request, reply) => {
    const { limit, offset } = paginationSchema.parse(request.query);

    const result = await pnodeService.getPNodes({
      limit,
      offset,
      sortBy: 'lastSeenAt',
      sortOrder: 'desc',
    });

    // Sort by uptime percentage
    const sortedByUptime = result.data
      .filter((p) => p.uptimePercentage !== null && p.totalChecks !== null && p.totalChecks > 0)
      .sort((a, b) => (b.uptimePercentage ?? 0) - (a.uptimePercentage ?? 0))
      .map((p, index) => ({
        rank: index + 1,
        id: p.id,
        pubkey: p.pubkey,
        uptimePercentage: p.uptimePercentage,
        totalChecks: p.totalChecks,
        successfulChecks: p.successfulChecks,
        status: p.status,
        lastSeenAt: p.lastSeenAt,
      }));

    return reply.send({
      leaderboard: sortedByUptime,
      total: sortedByUptime.length,
    });
  });
};

