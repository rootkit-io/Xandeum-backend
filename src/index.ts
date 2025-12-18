import Fastify from 'fastify';
import cors from '@fastify/cors';
import websocket from '@fastify/websocket';
import rateLimit from '@fastify/rate-limit';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';
import { config } from './config/index.js';
import { db, closeDb } from './db/index.js';
import { redis, closeRedis } from './cache/redis.js';
import { pnodesRoutes } from './routes/pnodes.js';
import { statsRoutes } from './routes/stats.js';
import { alertsRoutes } from './routes/alerts.js';
import { leaderboardRoutes } from './routes/leaderboard.js';
import { exportRoutes } from './routes/export.js';
import { websocketHandler } from './websocket/handler.js';
import { startCollectorJobs, stopCollectorJobs } from './jobs/collector.js';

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
      allowList: ['127.0.0.1', '::1'], // Allow localhost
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

    // Health check endpoint (no rate limit)
    app.get('/health', { config: { rateLimit: false } }, async () => {
      return {
        status: 'ok',
        timestamp: new Date().toISOString(),
        database: db ? 'connected' : 'disconnected',
        redis: redis.status === 'ready' ? 'connected' : 'disconnected',
        version: '1.0.0',
      };
    });

    // API info endpoint
    app.get('/', async () => {
      return {
        name: 'Xandeum pNode Analytics API',
        version: '1.0.0',
        description: 'Analytics platform for Xandeum pNodes',
        endpoints: {
          pnodes: '/api/pnodes',
          stats: '/api/stats',
          alerts: '/api/alerts',
          leaderboard: '/api/leaderboard',
          export: '/api/export',
          websocket: '/ws',
          health: '/health',
        },
        documentation: 'See README.md for full API documentation',
      };
    });

    // Register routes
    await app.register(pnodesRoutes, { prefix: '/api/pnodes' });
    await app.register(statsRoutes, { prefix: '/api/stats' });
    await app.register(alertsRoutes, { prefix: '/api/alerts' });
    await app.register(leaderboardRoutes, { prefix: '/api/leaderboard' });
    await app.register(exportRoutes, { prefix: '/api/export' });

    // Register WebSocket handler
    await app.register(websocketHandler);

    // Start data collection jobs
    startCollectorJobs();

    // Start server
    await app.listen({ port: config.port, host: config.host });
    console.log(`🚀 Xandeum pNode Analytics API running at http://${config.host}:${config.port}`);
    console.log(`📊 Environment: ${config.nodeEnv}`);
    console.log(`📈 Endpoints: /api/pnodes, /api/stats, /api/alerts, /api/leaderboard, /api/export`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

// Graceful shutdown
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

