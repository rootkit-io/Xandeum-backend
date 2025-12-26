import cron from 'node-cron';
import fetch from 'node-fetch';
import { config } from '../config/index.js';
import { db } from '../db/index.js';
import { pnodes, snapshots, pnodeObservations } from '../db/schema.js';
import { eq, sql, lt } from 'drizzle-orm';
import { deleteCache, CACHE_KEYS } from '../cache/redis.js';
import { broadcastToAll } from '../websocket/handler.js';
import { lookupGeo, extractIP } from '../services/geo.js';

// Store scheduled tasks for cleanup
const scheduledTasks: cron.ScheduledTask[] = [];

// Seed nodes that can return the full network state
const SEED_NODES = [
  '192.190.136.36',
  '173.212.207.32',
  '45.151.122.71',
  '152.53.142.52',
];

interface PodFromPRPC {
  pubkey: string;
  address: string;
  version: string;
  storage_committed: number;
  storage_used: number;
  storage_usage_percent: number;
  uptime: number;
  last_seen_timestamp: number;
  is_public: boolean;
  rpc_port: number;
}

interface PRPCResponse {
  jsonrpc: string;
  id: number;
  result?: {
    pods: PodFromPRPC[];
  };
  error?: {
    code: number;
    message: string;
  };
}

/**
 * Fetch pods from a single seed node via pRPC
 * Uses node-fetch to bypass Node.js built-in fetch port restrictions
 */
async function fetchPodsFromSeed(seedIp: string): Promise<PodFromPRPC[]> {
  const url = `http://${seedIp}:${config.prpcPort}/rpc`;
  
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.prpcTimeout);
  
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'get-pods-with-stats',
        params: [],
      }),
      signal: controller.signal,
    });
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    
    const data = await response.json() as PRPCResponse;
    
    if (data.error) {
      throw new Error(data.error.message);
    }
    
    return data.result?.pods ?? [];
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Try multiple seed nodes with failover
 */
async function fetchPodsWithFailover(): Promise<{ pods: PodFromPRPC[]; sourceNode: string } | null> {
  for (const seedIp of SEED_NODES) {
    try {
      console.log(`[Collector] Trying seed node ${seedIp}...`);
      const pods = await fetchPodsFromSeed(seedIp);
      console.log(`[Collector] Got ${pods.length} pNodes from ${seedIp}`);
      return { pods, sourceNode: seedIp };
    } catch (error) {
      console.warn(`[Collector] Seed ${seedIp} failed:`, error instanceof Error ? error.message : error);
    }
  }
  
  console.error('[Collector] All seed nodes failed');
  return null;
}

/**
 * Take a network snapshot - the main collection job
 * Runs every 15 minutes
 */
async function takeSnapshot() {
  console.log('[Collector] Taking network snapshot...');
  const startTime = Date.now();
  
  try {
    // Fetch from seed node
    const result = await fetchPodsWithFailover();
    
    if (!result || result.pods.length === 0) {
      console.error('[Collector] No pods returned from any seed node');
      return;
    }
    
    const { pods, sourceNode } = result;
    
    // Calculate aggregates
    let totalStorageCommitted = 0;
    let totalStorageUsed = 0;
    const versionCounts: Record<string, number> = {};
    
    for (const pod of pods) {
      totalStorageCommitted += pod.storage_committed || 0;
      totalStorageUsed += pod.storage_used || 0;
      
      const version = pod.version || 'unknown';
      versionCounts[version] = (versionCounts[version] || 0) + 1;
    }
    
    // Create snapshot record
    const snapshotResult = await db.insert(snapshots).values({
      sourceNode,
      totalPnodesObserved: pods.length,
      totalStorageCommitted,
      totalStorageUsed,
      versionDistribution: versionCounts,
    }).returning();
    
    const snapshot = snapshotResult[0];
    if (!snapshot) {
      console.error('[Collector] Failed to create snapshot');
      return;
    }
    
    // Upsert pNodes and create observations
    let newNodes = 0;
    let updatedNodes = 0;
    
    for (const pod of pods) {
      // Upsert pNode
      const existing = await db
        .select()
        .from(pnodes)
        .where(eq(pnodes.pubkey, pod.pubkey))
        .limit(1);
      
      let pnodeId: string;
      
      // Lookup geolocation from IP address
      const ip = extractIP(pod.address);
      const geo = lookupGeo(ip);
      
      const existingNode = existing[0];
      if (!existingNode) {
        // New pNode
        const insertResult = await db.insert(pnodes).values({
          pubkey: pod.pubkey,
          address: pod.address,
          version: pod.version,
          storageCommitted: pod.storage_committed,
          storageUsed: pod.storage_used,
          storageUsagePercent: pod.storage_usage_percent,
          uptimeSeconds: pod.uptime,
          lastSeenTimestamp: pod.last_seen_timestamp,
          isPublic: pod.is_public,
          rpcPort: pod.rpc_port,
          observationCount: 1,
          // Geo data
          country: geo?.countryCode ?? null,
          city: geo?.city ?? null,
          region: geo?.region ?? null,
          latitude: geo?.latitude ?? null,
          longitude: geo?.longitude ?? null,
          countryFlag: geo?.flag ?? null,
        }).returning();
        const inserted = insertResult[0];
        if (!inserted) continue;
        pnodeId = inserted.id;
        newNodes++;
      } else {
        // Update existing pNode
        pnodeId = existingNode.id;
        await db.update(pnodes)
          .set({
            address: pod.address,
            version: pod.version,
            storageCommitted: pod.storage_committed,
            storageUsed: pod.storage_used,
            storageUsagePercent: pod.storage_usage_percent,
            uptimeSeconds: pod.uptime,
            lastSeenTimestamp: pod.last_seen_timestamp,
            isPublic: pod.is_public,
            rpcPort: pod.rpc_port,
            lastObservedAt: new Date(),
            observationCount: sql`${pnodes.observationCount} + 1`,
            updatedAt: new Date(),
            // Update geo data if changed
            country: geo?.countryCode ?? existingNode.country,
            city: geo?.city ?? existingNode.city,
            region: geo?.region ?? existingNode.region,
            latitude: geo?.latitude ?? existingNode.latitude,
            longitude: geo?.longitude ?? existingNode.longitude,
            countryFlag: geo?.flag ?? existingNode.countryFlag,
          })
          .where(eq(pnodes.id, pnodeId));
        updatedNodes++;
      }
      
      // Create observation record
      await db.insert(pnodeObservations).values({
        snapshotId: snapshot.id,
        pnodeId,
        address: pod.address,
        version: pod.version,
        storageCommitted: pod.storage_committed,
        storageUsed: pod.storage_used,
        storageUsagePercent: pod.storage_usage_percent,
        uptimeSeconds: pod.uptime,
        reportedLastSeen: pod.last_seen_timestamp,
        isPublic: pod.is_public,
      });
    }
    
    const duration = Date.now() - startTime;
    console.log(
      `[Collector] Snapshot complete: ${pods.length} pNodes (${newNodes} new, ${updatedNodes} updated), took ${duration}ms`
    );
    
    // Invalidate caches
    await deleteCache(CACHE_KEYS.PNODE_LIST);
    await deleteCache(CACHE_KEYS.NETWORK_STATS);
    
    // Broadcast update
    broadcastToAll({
      type: 'snapshot_complete',
      data: {
        snapshotId: snapshot.id,
        pnodesObserved: pods.length,
        newNodes,
        updatedNodes,
        totalStorageCommittedGB: Math.round(totalStorageCommitted / 1e9),
        timestamp: new Date().toISOString(),
      },
    });
    
  } catch (error) {
    console.error('[Collector] Snapshot error:', error);
  }
}

/**
 * Clean up old data to prevent database bloat
 */
async function cleanupOldData() {
  console.log('[Collector] Starting data cleanup...');
  
  try {
    const now = new Date();
    
    // Delete snapshots older than 90 days
    const retention = new Date(now);
    retention.setDate(retention.getDate() - 90);
    
    // Delete old snapshots (observations cascade delete)
    const deletedSnapshots = await db
      .delete(snapshots)
      .where(lt(snapshots.takenAt, retention))
      .returning();
    
    console.log(`[Collector] Cleanup complete: ${deletedSnapshots.length} snapshots removed`);
  } catch (error) {
    console.error('[Collector] Cleanup error:', error);
  }
}

/**
 * Start all collector jobs
 */
export function startCollectorJobs() {
  console.log('[Collector] Starting scheduled jobs...');
  
  // Take snapshot every 15 minutes
  const snapshotTask = cron.schedule('*/15 * * * *', takeSnapshot, {
    scheduled: true,
    runOnInit: true, // Run immediately on startup
  });
  scheduledTasks.push(snapshotTask);
  console.log('[Collector] Snapshot scheduled: every 15 minutes');
  
  // Cleanup at configured hour (default 3 AM)
  const cleanupTask = cron.schedule(`0 ${config.cleanupHour} * * *`, cleanupOldData, {
    scheduled: true,
  });
  scheduledTasks.push(cleanupTask);
  console.log(`[Collector] Cleanup scheduled: daily at ${config.cleanupHour}:00`);
  
  console.log('[Collector] All jobs started');
}

/**
 * Stop all collector jobs
 */
export function stopCollectorJobs() {
  console.log('[Collector] Stopping scheduled jobs...');
  
  for (const task of scheduledTasks) {
    task.stop();
  }
  
  scheduledTasks.length = 0;
  console.log('[Collector] All jobs stopped');
}

/**
 * Manually trigger a snapshot
 */
export async function triggerSnapshot() {
  await takeSnapshot();
}

/**
 * Get collector status
 */
export function getCollectorStatus() {
  return {
    seedNodes: SEED_NODES,
    snapshotInterval: '15 minutes',
    scheduledTasksCount: scheduledTasks.length,
  };
}
