import { Redis } from 'ioredis';
import { config } from '../config/index.js';

// Track connection state
let isConnected = false;
let hasLoggedWarning = false;
const MAX_CONNECTION_ATTEMPTS = 5;
const INITIAL_RETRY_DELAY = 1000; // 1 second

// Create Redis client with improved error handling
export const redis = new Redis(config.redisUrl, {
  maxRetriesPerRequest: null, // Disable per-request retries, use connection retry strategy instead
  lazyConnect: false, // Try to connect immediately
  retryStrategy: (times: number) => {
    if (times > MAX_CONNECTION_ATTEMPTS) {
      if (!hasLoggedWarning) {
        console.warn('⚠️  Redis: Unable to connect after multiple attempts. Application will continue without caching.');
        console.warn('   To enable Redis, ensure Redis is running and accessible at:', config.redisUrl);
        hasLoggedWarning = true;
      }
      return null; // Stop retrying
    }
    const delay = Math.min(times * INITIAL_RETRY_DELAY, 30000); // Max 30 seconds
    return delay;
  },
  enableOfflineQueue: false, // Don't queue commands when disconnected
  showFriendlyErrorStack: false,
});

redis.on('connect', () => {
  isConnected = true;
  hasLoggedWarning = false;
  console.log('✅ Redis connected');
});

redis.on('ready', () => {
  isConnected = true;
  console.log('✅ Redis ready');
});

redis.on('error', (err: Error) => {
  isConnected = false;
  // Completely suppress connection-related errors - they're expected when Redis is not running
  // The retry strategy will handle connection attempts and show a single warning when max attempts are reached
  // Only log unexpected errors that aren't connection-related
  const errorMsg = (err?.message || '').trim();
  const errorCode = (err && typeof err === 'object' && 'code' in err) ? String(err.code) : '';
  
  // Suppress all connection errors and empty messages
  const isConnectionError = 
    !errorMsg ||
    errorMsg === '' ||
    errorCode === 'ECONNREFUSED' ||
    errorCode === 'ENOTFOUND' ||
    errorMsg.includes('ECONNREFUSED') ||
    errorMsg.includes('Connection') ||
    errorMsg.includes('connect') ||
    errorMsg.includes('ENOTFOUND');
  
  // Only log non-connection errors
  if (!isConnectionError) {
    console.error('Redis error:', errorMsg || 'Unknown error');
  }
});

redis.on('close', () => {
  isConnected = false;
  // Suppress close messages during initial connection attempts
  // Only log if we were previously connected and it's an unexpected close
});

// Helper to check if Redis is available
export function isRedisConnected(): boolean {
  return isConnected && redis.status === 'ready';
}

// Cache key prefixes
export const CACHE_KEYS = {
  PNODE_LIST: 'pnodes:list',
  PNODE_DETAIL: (id: string) => `pnodes:detail:${id}`,
  PNODE_STATS: (id: string) => `pnodes:stats:${id}`,
  NETWORK_STATS: 'stats:network',
  NETWORK_TRENDS: 'stats:trends',
} as const;

// Default TTL values (in seconds)
export const CACHE_TTL = {
  SHORT: 30,      // 30 seconds
  MEDIUM: 300,    // 5 minutes
  LONG: 3600,     // 1 hour
} as const;

// Helper functions with connection checks
export async function getCache<T>(key: string): Promise<T | null> {
  if (!isRedisConnected()) {
    return null; // Gracefully degrade when Redis is unavailable
  }
  try {
    const data = await redis.get(key);
    if (data) {
      return JSON.parse(data) as T;
    }
    return null;
  } catch {
    // Silently fail - cache is optional
    return null;
  }
}

export async function setCache<T>(key: string, value: T, ttl: number = CACHE_TTL.MEDIUM): Promise<void> {
  if (!isRedisConnected()) {
    return; // Gracefully degrade when Redis is unavailable
  }
  try {
    await redis.setex(key, ttl, JSON.stringify(value));
  } catch (err) {
    // Silently fail - cache is optional
    // Only log if it's not a connection error
    if (err instanceof Error && !err.message.includes('ECONNREFUSED') && !err.message.includes('Connection')) {
      console.warn('Cache set error:', err.message);
    }
  }
}

export async function deleteCache(key: string): Promise<void> {
  if (!isRedisConnected()) {
    return; // Gracefully degrade when Redis is unavailable
  }
  try {
    await redis.del(key);
  } catch {
    // Silently fail - cache is optional
  }
}

export async function deleteCachePattern(pattern: string): Promise<void> {
  if (!isRedisConnected()) {
    return; // Gracefully degrade when Redis is unavailable
  }
  try {
    const keys = await redis.keys(pattern);
    if (keys.length > 0) {
      await redis.del(...keys);
    }
  } catch {
    // Silently fail - cache is optional
  }
}

// Close Redis connection
export async function closeRedis(): Promise<void> {
  try {
    if (isRedisConnected()) {
      await redis.quit();
      console.log('Redis connection closed');
    }
  } catch {
    // Ignore errors during shutdown
  }
}

