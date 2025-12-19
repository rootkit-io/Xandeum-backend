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
  // Note: These are IP addresses only - pRPC port (6000) is used for connections
  // Updated with fresh public pNodes (2024) - selected subset for redundancy
  seedNodes: (process.env['SEED_NODES'] ?? 
    '173.212.207.32,152.53.236.91,62.171.138.27,89.123.115.81,45.151.122.77,161.97.185.116,192.190.136.28,173.249.3.118'
  ).split(',').map(ip => ip.trim()).filter(ip => ip.length > 0),

  // Data Collection Intervals (seconds)
  statsPollInterval: parseInt(process.env['STATS_POLL_INTERVAL'] ?? '30', 10),
  discoveryInterval: parseInt(process.env['DISCOVERY_INTERVAL'] ?? '300', 10),
  cleanupHour: parseInt(process.env['CLEANUP_HOUR'] ?? '3', 10),

  // Alert Configuration
  alertCheckInterval: parseInt(process.env['ALERT_CHECK_INTERVAL'] ?? '60', 10),

  // pRPC Connection Configuration
  prpcTimeout: parseInt(process.env['PRPC_TIMEOUT'] ?? '10000', 10), // 10 seconds default
  prpcRetries: parseInt(process.env['PRPC_RETRIES'] ?? '2', 10), // 2 retries default
  prpcRetryDelay: parseInt(process.env['PRPC_RETRY_DELAY'] ?? '1000', 10), // 1 second delay
} as const;

export type Config = typeof config;

