import 'dotenv/config';

export const config = {
  // Server
  port: parseInt(process.env['PORT'] ?? '3000', 10),
  host: process.env['HOST'] ?? '0.0.0.0',
  nodeEnv: process.env['NODE_ENV'] ?? 'development',
  isDev: process.env['NODE_ENV'] !== 'production',

  // Database
  databaseUrl: process.env['DATABASE_URL'] ?? 'postgresql://localhost:5432/xandeum_analytics',

  // Redis
  redisUrl: process.env['REDIS_URL'] ?? 'redis://localhost:6379',

  // Xandeum pRPC (default port for v0.7.0+ pNodes)
  prpcPort: parseInt(process.env['PRPC_PORT'] ?? '6000', 10),

  // Pod Credits API
  podCreditsEndpoint: process.env['POD_CREDITS_ENDPOINT'] ?? 'https://podcredits.xandeum.network/api/pods-credits',

  // Seed nodes for initial discovery (comma-separated IPs)
  seedNodes: (process.env['SEED_NODES'] ?? '173.212.203.145,173.212.220.65,161.97.97.41,192.190.136.36,192.190.136.37,192.190.136.38,192.190.136.28,192.190.136.29,207.244.255.1').split(','),

  // Data Collection Intervals (seconds)
  statsPollInterval: parseInt(process.env['STATS_POLL_INTERVAL'] ?? '30', 10),
  discoveryInterval: parseInt(process.env['DISCOVERY_INTERVAL'] ?? '300', 10),
  cleanupHour: parseInt(process.env['CLEANUP_HOUR'] ?? '3', 10),

  // Alert Configuration
  alertCheckInterval: parseInt(process.env['ALERT_CHECK_INTERVAL'] ?? '60', 10),
} as const;

export type Config = typeof config;

