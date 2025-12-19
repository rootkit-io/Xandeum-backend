import cron from 'node-cron';
import { sql, lt } from 'drizzle-orm';
import { config } from '../config/index.js';
import { db, pnodes, pnodeStats, pnodeEvents, creditsHistory } from '../db/index.js';
import { pnodeService } from '../services/pnode.service.js';
import { alertService } from '../services/alert.service.js';
import { creditsService } from '../services/credits.service.js';
import { deleteCache, deleteCachePattern, CACHE_KEYS } from '../cache/redis.js';
import { broadcastToAll } from '../websocket/handler.js';

// Store scheduled tasks for cleanup
const scheduledTasks: cron.ScheduledTask[] = [];

/**
 * Poll all online pNodes for latest stats
 */
async function pollActiveNodes() {
  console.log('[Collector] Starting stats poll...');
  const startTime = Date.now();

  try {
    // Get all online pNodes
    const onlinePNodes = await db
      .select()
      .from(pnodes)
      .where(sql`${pnodes.status} = 'online' OR ${pnodes.status} = 'unknown'`);

    let successCount = 0;
    let failCount = 0;

    // Poll in batches to avoid overwhelming the network
    const batchSize = 10;
    for (let i = 0; i < onlinePNodes.length; i += batchSize) {
      const batch = onlinePNodes.slice(i, i + batchSize);
      const results = await Promise.allSettled(
        batch.map((pnode) => pnodeService.pollPNode(pnode))
      );

      for (const result of results) {
        if (result.status === 'fulfilled' && result.value) {
          successCount++;
        } else {
          failCount++;
        }
      }
    }

    const duration = Date.now() - startTime;
    const totalPolled = successCount + failCount;
    const successRate = totalPolled > 0 ? ((successCount / totalPolled) * 100).toFixed(1) : '0';
    
    console.log(
      `[Collector] Stats poll complete: ${successCount} success, ${failCount} failed (${successRate}% success rate), took ${duration}ms`
    );
    
    // Warn if success rate is very low
    if (totalPolled > 10 && parseFloat(successRate) < 10) {
      console.warn(
        `[Collector] ⚠️  Very low success rate (${successRate}%). This may indicate:`
      );
      console.warn(
        `   - Network connectivity issues`
      );
      console.warn(
        `   - pNodes are offline or behind firewalls`
      );
      console.warn(
        `   - Incorrect IP addresses in database`
      );
      console.warn(
        `   - pRPC port (${config.prpcPort}) may be incorrect for some nodes`
      );
    }

    // Invalidate cache
    await deleteCache(CACHE_KEYS.PNODE_LIST);
    await deleteCache(CACHE_KEYS.NETWORK_STATS);

    // Broadcast update to connected clients
    broadcastToAll({
      type: 'stats_updated',
      data: {
        successCount,
        failCount,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('[Collector] Stats poll error:', error);
  }
}

/**
 * Discover new pNodes from gossip
 */
async function discoverNodes() {
  console.log('[Collector] Starting pNode discovery...');
  const startTime = Date.now();

  try {
    const result = await pnodeService.discoverPNodes();
    const duration = Date.now() - startTime;

    console.log(
      `[Collector] Discovery complete: ${result.discovered} new, ${result.updated} updated, took ${duration}ms`
    );

    if (result.discovered > 0) {
      // Broadcast new nodes to connected clients
      broadcastToAll({
        type: 'nodes_discovered',
        data: {
          newCount: result.discovered,
          updatedCount: result.updated,
          timestamp: new Date().toISOString(),
        },
      });
    }
  } catch (error) {
    console.error('[Collector] Discovery error:', error);
  }
}

/**
 * Check all active alerts
 */
async function checkAlerts() {
  console.log('[Collector] Checking alerts...');

  try {
    const results = await alertService.checkAlerts();
    const triggered = results.filter((r) => r.triggered);

    if (triggered.length > 0) {
      console.log(`[Collector] ${triggered.length} alerts triggered`);
    }
  } catch (error) {
    console.error('[Collector] Alert check error:', error);
  }
}

/**
 * Sync pod credits from the credits API
 */
async function syncCredits() {
  console.log('[Collector] Starting credits sync...');
  const startTime = Date.now();

  try {
    const result = await creditsService.syncCredits();
    const duration = Date.now() - startTime;

    console.log(
      `[Collector] Credits sync complete: ${result.updated} updated, ${result.new} new, took ${duration}ms`
    );

    // Broadcast credits update to connected clients
    broadcastToAll({
      type: 'credits_updated',
      data: {
        updatedCount: result.updated,
        newCount: result.new,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('[Collector] Credits sync error:', error);
  }
}

/**
 * Clean up old data to prevent database bloat
 */
async function cleanupOldData() {
  console.log('[Collector] Starting data cleanup...');

  try {
    const now = new Date();

    // Delete stats older than 30 days
    const statsRetention = new Date(now);
    statsRetention.setDate(statsRetention.getDate() - 30);

    const deletedStats = await db
      .delete(pnodeStats)
      .where(lt(pnodeStats.recordedAt, statsRetention))
      .returning();

    // Delete events older than 90 days
    const eventsRetention = new Date(now);
    eventsRetention.setDate(eventsRetention.getDate() - 90);

    const deletedEvents = await db
      .delete(pnodeEvents)
      .where(lt(pnodeEvents.occurredAt, eventsRetention))
      .returning();

    // Delete credits history older than 90 days
    const deletedCredits = await db
      .delete(creditsHistory)
      .where(lt(creditsHistory.recordedAt, eventsRetention))
      .returning();

    console.log(
      `[Collector] Cleanup complete: ${deletedStats.length} stats, ${deletedEvents.length} events, ${deletedCredits.length} credits history removed`
    );

    // Clear all caches after cleanup
    await deleteCachePattern('pnodes:*');
    await deleteCachePattern('stats:*');
  } catch (error) {
    console.error('[Collector] Cleanup error:', error);
  }
}

/**
 * Start all collector jobs
 */
export function startCollectorJobs() {
  console.log('[Collector] Starting scheduled jobs...');

  // Poll active nodes every 30 seconds
  const statsPollCron = `*/${config.statsPollInterval} * * * * *`;
  const statsTask = cron.schedule(statsPollCron, pollActiveNodes, {
    scheduled: true,
    runOnInit: false, // Don't run immediately on startup
  });
  scheduledTasks.push(statsTask);
  console.log(`[Collector] Stats poll scheduled: every ${config.statsPollInterval}s`);

  // Discover nodes every 5 minutes
  const discoveryMinutes = Math.floor(config.discoveryInterval / 60);
  const discoveryTask = cron.schedule(`*/${discoveryMinutes} * * * *`, discoverNodes, {
    scheduled: true,
    runOnInit: true, // Run immediately on startup to populate initial data
  });
  scheduledTasks.push(discoveryTask);
  console.log(`[Collector] Discovery scheduled: every ${discoveryMinutes} minutes`);

  // Check alerts every minute
  const alertMinutes = Math.max(1, Math.floor(config.alertCheckInterval / 60));
  const alertTask = cron.schedule(`*/${alertMinutes} * * * *`, checkAlerts, {
    scheduled: true,
    runOnInit: false,
  });
  scheduledTasks.push(alertTask);
  console.log(`[Collector] Alert check scheduled: every ${alertMinutes} minutes`);

  // Sync credits every 10 minutes
  const creditsTask = cron.schedule('*/10 * * * *', syncCredits, {
    scheduled: true,
    runOnInit: true, // Sync credits on startup
  });
  scheduledTasks.push(creditsTask);
  console.log('[Collector] Credits sync scheduled: every 10 minutes');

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
 * Manually trigger a specific job
 */
export async function triggerJob(jobName: 'poll' | 'discover' | 'alerts' | 'credits' | 'cleanup') {
  switch (jobName) {
    case 'poll':
      await pollActiveNodes();
      break;
    case 'discover':
      await discoverNodes();
      break;
    case 'alerts':
      await checkAlerts();
      break;
    case 'credits':
      await syncCredits();
      break;
    case 'cleanup':
      await cleanupOldData();
      break;
  }
}

