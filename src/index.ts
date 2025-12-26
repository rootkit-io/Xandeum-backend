import Fastify from 'fastify';
import cors from '@fastify/cors';
import websocket from '@fastify/websocket';
import rateLimit from '@fastify/rate-limit';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';
import { config } from './config/index.js';
import { db, closeDb } from './db/index.js';
import { closeRedis, isRedisConnected } from './cache/redis.js';
import { pnodesRoutes } from './routes/pnodes.js';
import { statsRoutes } from './routes/stats.js';
import { exportRoutes } from './routes/export.js';
import { websocketHandler } from './websocket/handler.js';
import { startCollectorJobs, stopCollectorJobs, getCollectorStatus } from './jobs/collector.js';

const app = Fastify({
  logger: config.isDev
    ? {
        level: 'debug',
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
          },
        },
      }
    : {
        level: 'info',
      },
});

// Set up Zod validators
app.setValidatorCompiler(validatorCompiler);
app.setSerializerCompiler(serializerCompiler);

async function bootstrap() {
  try {
    // Register plugins
    await app.register(cors, {
      origin: true,
      credentials: true,
    });

    // Rate limiting - 100 requests per minute per IP
    await app.register(rateLimit, {
      max: 100,
      timeWindow: '1 minute',
      cache: 10000,
      allowList: ['127.0.0.1', '::1'],
      keyGenerator: (request) => {
        return request.ip;
      },
      errorResponseBuilder: (_request, context) => {
        return {
          statusCode: 429,
          error: 'Too Many Requests',
          message: `Rate limit exceeded. Try again in ${Math.ceil(context.ttl / 1000)} seconds.`,
          retryAfter: Math.ceil(context.ttl / 1000),
        };
      },
    });

    await app.register(websocket);

    // Health check endpoint
    app.get('/health', { config: { rateLimit: false } }, async () => {
      return {
        status: 'ok',
        timestamp: new Date().toISOString(),
        database: db ? 'connected' : 'disconnected',
        redis: isRedisConnected() ? 'connected' : 'disconnected',
        collector: getCollectorStatus(),
        version: '2.0.0',
      };
    });

    // API info endpoint
    app.get('/', async () => {
      return {
        name: 'Xandeum pNode Analytics API',
        version: '2.0.0',
        description: 'Clean analytics platform for Xandeum pNodes - raw data only',
        endpoints: {
          pnodes: {
            list: 'GET /api/pnodes?search=&sort=storage_committed&order=desc&limit=100',
            search: 'GET /api/pnodes/search/:query',
            ranking: 'GET /api/pnodes/ranking?sort=storage_committed&limit=50',
            single: 'GET /api/pnodes/:pubkey',
            history: 'GET /api/pnodes/:pubkey/history?period=7d',
            versions: 'GET /api/pnodes/stats/versions',
            triggerSnapshot: 'POST /api/pnodes/snapshot',
          },
          stats: {
            current: 'GET /api/stats',
            snapshots: 'GET /api/stats/snapshots?period=7d',
            networkSize: 'GET /api/stats/network-size?period=7d',
            storageTrend: 'GET /api/stats/storage-trend?period=7d',
            versionTrend: 'GET /api/stats/version-trend?period=7d',
            newNodes: 'GET /api/stats/new-nodes?period=7d',
          },
          export: {
            pnodes: 'GET /api/export/pnodes?format=json|csv',
            ranking: 'GET /api/export/ranking?format=json|csv',
            snapshots: 'GET /api/export/snapshots?period=7d&format=json|csv',
            pnodeHistory: 'GET /api/export/pnodes/:pubkey/history?period=7d&format=json|csv',
          },
          websocket: '/ws',
          health: '/health',
        },
        principles: [
          'Only raw pRPC data - no invented metrics',
          'Snapshot-based collection every 15 minutes',
          'Historical time-series from observations',
          'No health scores, reliability ratings, or geolocation',
        ],
      };
    });

    // Register routes
    await app.register(pnodesRoutes, { prefix: '/api/pnodes' });
    await app.register(statsRoutes, { prefix: '/api/stats' });
    await app.register(exportRoutes, { prefix: '/api/export' });

    // Register WebSocket handler
    await app.register(websocketHandler);

    // Start data collection jobs
    startCollectorJobs();

    // Start server
    try {
      await app.listen({ port: config.port, host: config.host });
      console.log(`🚀 Xandeum pNode Analytics API v2.0 running at http://${config.host}:${config.port}`);
      console.log(`📊 Environment: ${config.nodeEnv}`);
      console.log(`📈 Endpoints: /api/pnodes, /api/stats`);
      console.log(`⏱️  Snapshot interval: every 15 minutes`);
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'code' in err && err.code === 'EADDRINUSE') {
        console.error('\n❌ Port conflict detected!');
        console.error(`   Port ${config.port} is already in use.`);
        console.error(`   lsof -ti:${config.port} | xargs kill -9`);
        process.exit(1);
      }
      throw err;
    }
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

// Graceful shutdown
// eslint-disable-next-line no-undef
const signals: NodeJS.Signals[] = ['SIGINT', 'SIGTERM'];
signals.forEach((signal) => {
  process.on(signal, async () => {
    console.log(`\n${signal} received, shutting down gracefully...`);
    stopCollectorJobs();
    await closeRedis();
    await closeDb();
    await app.close();
    process.exit(0);
  });
});

bootstrap();
