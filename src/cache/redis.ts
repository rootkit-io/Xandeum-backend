import { Redis } from 'ioredis';
import { config } from '../config/index.js';

// Create Redis client
export const redis = new Redis(config.redisUrl, {
  maxRetriesPerRequest: 3,
  lazyConnect: true,
});

redis.on('connect', () => {
  console.log('Redis connected');
});

redis.on('error', (err: Error) => {
  console.error('Redis error:', err.message);
});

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

// Helper functions
export async function getCache<T>(key: string): Promise<T | null> {
  try {
    const data = await redis.get(key);
    if (data) {
      return JSON.parse(data) as T;
    }
    return null;
  } catch {
    return null;
  }
}

export async function setCache<T>(key: string, value: T, ttl: number = CACHE_TTL.MEDIUM): Promise<void> {
  try {
    await redis.setex(key, ttl, JSON.stringify(value));
  } catch (err) {
    console.error('Cache set error:', err);
  }
}

export async function deleteCache(key: string): Promise<void> {
  try {
    await redis.del(key);
  } catch (err) {
    console.error('Cache delete error:', err);
  }
}

export async function deleteCachePattern(pattern: string): Promise<void> {
  try {
    const keys = await redis.keys(pattern);
    if (keys.length > 0) {
      await redis.del(...keys);
    }
  } catch (err) {
    console.error('Cache pattern delete error:', err);
  }
}

// Close Redis connection
export async function closeRedis(): Promise<void> {
  await redis.quit();
  console.log('Redis connection closed');
}

