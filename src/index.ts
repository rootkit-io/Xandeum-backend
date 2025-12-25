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
import { alertsRoutes } from './routes/alerts.js';
import { leaderboardRoutes } from './routes/leaderboard.js';
import { exportRoutes } from './routes/export.js';
import analyticsRoutes from './routes/analytics.js';
import { websocketHandler } from './websocket/handler.js';
import { startCollectorJobs, stopCollectorJobs } from './jobs/collector.js';
import { checkPrpcPorts, checkTcpPort } from './utils/port-checker.js';
import { pnodeService } from './services/pnode.service.js';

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
        redis: isRedisConnected() ? 'connected' : 'disconnected',
        version: '1.0.0',
      };
    });

    // pRPC port connectivity check endpoint
    app.get('/health/prpc', { config: { rateLimit: false } }, async (request, reply) => {
      const query = request.query as { limit?: string; sample?: string };
      const limit = query.limit ? parseInt(query.limit, 10) : 10;
      const sampleOnly = query.sample === 'true';

      try {
        // Get pNodes to check
        let pnodeIps: string[];
        
        if (sampleOnly) {
          // Sample a few random pNodes
          const allPNodes = await pnodeService.getPNodes({ limit: 50 });
          const shuffled = allPNodes.data.sort(() => 0.5 - Math.random());
          pnodeIps = shuffled
            .slice(0, limit)
            .map((p) => p.ipAddress)
            .filter((ip): ip is string => Boolean(ip));
        } else {
          // Check seed nodes
          pnodeIps = config.seedNodes.slice(0, limit);
        }

        if (pnodeIps.length === 0) {
          return reply.status(404).send({
            error: 'No pNodes found to check',
            message: 'Try running discovery first: POST /api/pnodes/discover',
          });
        }

        // Check ports
        const result = await checkPrpcPorts(pnodeIps, config.prpcPort, 5000);

        return {
          timestamp: new Date().toISOString(),
          prpcPort: config.prpcPort,
          checked: result.total,
          reachable: result.reachable,
          unreachable: result.unreachable,
          successRate: result.total > 0 ? ((result.reachable / result.total) * 100).toFixed(1) + '%' : '0%',
          results: result.results.map((r) => ({
            host: r.host,
            port: r.port,
            status: r.reachable ? '✅ reachable' : '❌ unreachable',
            latency: r.latency ? `${r.latency}ms` : undefined,
            error: r.error,
          })),
        };
      } catch (error) {
        return reply.status(500).send({
          error: 'Failed to check pRPC ports',
          message: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    });

    // Check a specific pNode's pRPC port
    app.get('/health/prpc/:ip', { config: { rateLimit: false } }, async (request, reply) => {
      const params = request.params as { ip: string };
      const query = request.query as { port?: string };
      const port = query.port ? parseInt(query.port, 10) : config.prpcPort;

      try {
        const result = await checkTcpPort(params.ip, port, 5000);

        return {
          timestamp: new Date().toISOString(),
          host: result.host,
          port: result.port,
          reachable: result.reachable,
          status: result.reachable ? '✅ reachable' : '❌ unreachable',
          latency: result.latency ? `${result.latency}ms` : undefined,
          error: result.error,
          endpoint: `http://${result.host}:${result.port}/rpc`,
        };
      } catch (error) {
        return reply.status(500).send({
          error: 'Failed to check pRPC port',
          message: error instanceof Error ? error.message : 'Unknown error',
        });
      }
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
          analytics: '/api/analytics',
          websocket: '/ws',
          health: '/health',
          healthPrpc: '/health/prpc',
          diagnostics: '/api/pnodes/diagnostics/invalid-ips',
        },
        analyticsEndpoints: {
          chartUptime: '/api/analytics/chart/uptime?period=7d&interval=1h',
          chartStorage: '/api/analytics/chart/storage?period=30d&interval=1d',
          chartPerformance: '/api/analytics/chart/performance?period=24h&interval=15m',
          geographic: '/api/analytics/geographic',
          healthDistribution: '/api/analytics/health-distribution',
          anomalies: '/api/analytics/anomalies',
          connectionHealth: '/api/analytics/connection-health',
          networkOverview: '/api/analytics/network-overview',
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
    await app.register(analyticsRoutes, { prefix: '/api/analytics' });

    // Register WebSocket handler
    await app.register(websocketHandler);

    // Start data collection jobs
    startCollectorJobs();

    // Start server
    try {
      await app.listen({ port: config.port, host: config.host });
      console.log(`🚀 Xandeum pNode Analytics API running at http://${config.host}:${config.port}`);
      console.log(`📊 Environment: ${config.nodeEnv}`);
      console.log(`📈 Endpoints: /api/pnodes, /api/stats, /api/alerts, /api/leaderboard, /api/export, /api/analytics`);
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'code' in err && err.code === 'EADDRINUSE') {
        console.error('\n❌ Port conflict detected!');
        console.error(`   Port ${config.port} is already in use.`);
        console.error('\n   To fix this, you can:');
        console.error(`   1. Find and kill the process using port ${config.port}:`);
        console.error(`      lsof -ti:${config.port} | xargs kill -9`);
        console.error(`   2. Or use a different port by setting PORT environment variable:`);
        console.error(`      PORT=3001 bun dev`);
        console.error('\n');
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

