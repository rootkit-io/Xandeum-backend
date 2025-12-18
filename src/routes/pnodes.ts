import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { pnodeService } from '../services/pnode.service.js';

// Request schemas
const listQuerySchema = z.object({
  status: z.enum(['online', 'offline', 'unknown']).optional(),
  search: z.string().optional(),
  version: z.string().optional(),
  limit: z.coerce.number().min(1).max(100).default(50),
  offset: z.coerce.number().min(0).default(0),
});

const idParamSchema = z.object({
  id: z.string().uuid(),
});

const statsQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  limit: z.coerce.number().min(1).max(500).default(100),
});

export const pnodesRoutes: FastifyPluginAsync = async (app) => {
  // GET /api/pnodes - List all pNodes with filtering
  app.get('/', async (request, reply) => {
    const query = listQuerySchema.parse(request.query);

    const result = await pnodeService.getPNodes({
      status: query.status,
      search: query.search,
      version: query.version,
      limit: query.limit,
      offset: query.offset,
    });

    return reply.send(result);
  });

  // GET /api/pnodes/versions - Get unique versions
  app.get('/versions', async (_request, reply) => {
    const versions = await pnodeService.getVersions();
    return reply.send({ versions });
  });

  // GET /api/pnodes/status-distribution - Get status counts
  app.get('/status-distribution', async (_request, reply) => {
    const distribution = await pnodeService.getStatusDistribution();
    return reply.send({ distribution });
  });

  // GET /api/pnodes/:id - Get pNode details
  app.get('/:id', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);

    const pnode = await pnodeService.getPNodeById(id);

    if (!pnode) {
      return reply.status(404).send({ error: 'pNode not found' });
    }

    return reply.send(pnode);
  });

  // GET /api/pnodes/:id/stats - Get historical stats
  app.get('/:id/stats', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const query = statsQuerySchema.parse(request.query);

    const pnode = await pnodeService.getPNodeById(id);

    if (!pnode) {
      return reply.status(404).send({ error: 'pNode not found' });
    }

    const stats = await pnodeService.getPNodeStats(id, {
      from: query.from ? new Date(query.from) : undefined,
      to: query.to ? new Date(query.to) : undefined,
      limit: query.limit,
    });

    return reply.send({
      pnodeId: id,
      stats,
      count: stats.length,
    });
  });

  // GET /api/pnodes/:id/events - Get pNode events
  app.get('/:id/events', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const { limit } = z.object({ limit: z.coerce.number().min(1).max(100).default(50) }).parse(request.query);

    const pnode = await pnodeService.getPNodeById(id);

    if (!pnode) {
      return reply.status(404).send({ error: 'pNode not found' });
    }

    const events = await pnodeService.getPNodeEvents(id, limit);

    return reply.send({
      pnodeId: id,
      events,
      count: events.length,
    });
  });

  // POST /api/pnodes/discover - Trigger pNode discovery
  app.post('/discover', async (_request, reply) => {
    const result = await pnodeService.discoverPNodes();

    return reply.send({
      message: 'Discovery completed',
      discovered: result.discovered,
      updated: result.updated,
    });
  });

  // POST /api/pnodes/:id/poll - Poll a specific pNode for latest data
  app.post('/:id/poll', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);

    const pnode = await pnodeService.getPNodeById(id);

    if (!pnode) {
      return reply.status(404).send({ error: 'pNode not found' });
    }

    const success = await pnodeService.pollPNode(pnode);

    return reply.send({
      message: success ? 'Poll successful' : 'Poll failed - pNode unreachable',
      success,
    });
  });
};

