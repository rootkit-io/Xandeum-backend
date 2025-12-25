import cron from 'node-cron';
import { sql, lt } from 'drizzle-orm';
import { config } from '../config/index.js';
import { db, pnodes, pnodeStats, pnodeEvents, creditsHistory } from '../db/index.js';
import { pnodeService } from '../services/pnode.service.js';
import { alertService } from '../services/alert.service.js';
import { creditsService } from '../services/credits.service.js';
import { geolocationService } from '../services/geolocation.service.js';
import { scoringService } from '../services/scoring.service.js';
import { anomalyService } from '../services/anomaly.service.js';
import { deleteCache, deleteCachePattern, CACHE_KEYS } from '../cache/redis.js';
import { broadcastToAll } from '../websocket/handler.js';
import { circuitBreakerRegistry } from '../prpc/circuit-breaker.js';
import { startConnectionPool, stopConnectionPool, getConnectionPool } from '../prpc/connection-pool.js';

// Store scheduled tasks for cleanup
const scheduledTasks: cron.ScheduledTask[] = [];

/**
 * Poll all online pNodes for latest stats
 * Uses circuit breaker to skip unhealthy nodes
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
    let skippedCount = 0;

    // Poll in batches to avoid overwhelming the network
    const batchSize = 10;
    for (let i = 0; i < onlinePNodes.length; i += batchSize) {
      const batch = onlinePNodes.slice(i, i + batchSize);
      const results = await Promise.allSettled(
        batch.map(async (pnode) => {
          // Skip nodes without IP address
          if (!pnode.ipAddress) {
            skippedCount++;
            return false;
          }
          
          // Check circuit breaker before polling
          const canAttempt = circuitBreakerRegistry.canAttempt(
            pnode.ipAddress, 
            config.prpcPort
          );
          
          if (!canAttempt) {
            // Skip nodes with open circuit breakers
            skippedCount++;
            return false;
          }
          
          return pnodeService.pollPNode(pnode);
        })
      );

      for (const result of results) {
        if (result.status === 'fulfilled' && result.value) {
          successCount++;
        } else if (result.status === 'rejected') {
          failCount++;
        }
      }
    }

    const duration = Date.now() - startTime;
    const totalPolled = successCount + failCount;
    const successRate = totalPolled > 0 ? ((successCount / totalPolled) * 100).toFixed(1) : '0';
    
    // Get circuit breaker stats
    const cbStats = circuitBreakerRegistry.getStats();
    
    console.log(
      `[Collector] Stats poll complete: ${successCount} success, ${failCount} failed, ${skippedCount} skipped (${successRate}% success rate), took ${duration}ms`
    );
    console.log(
      `[Collector] Circuit breakers: ${cbStats.open} open, ${cbStats.halfOpen} half-open, ${cbStats.closed} closed`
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
        skippedCount,
        circuitBreakers: cbStats,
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
 * Update geolocation data for pNodes without location info
 */
async function updateGeolocation() {
  console.log('[Collector] Starting geolocation update...');
  const startTime = Date.now();

  try {
    // Get pNodes without geolocation data
    const nodesWithoutGeo = await db
      .select()
      .from(pnodes)
      .where(sql`${pnodes.country} IS NULL OR ${pnodes.country} = ''`)
      .limit(50); // Process in batches to respect API rate limits

    if (nodesWithoutGeo.length === 0) {
      console.log('[Collector] All pNodes have geolocation data');
      return;
    }

    let updated = 0;
    for (const pnode of nodesWithoutGeo) {
      if (!pnode.ipAddress) continue; // Skip nodes without IP
      
      try {
        const geo = await geolocationService.getLocation(pnode.ipAddress);
        
        if (geo.country !== 'Unknown') {
          await db.execute(sql`
            UPDATE pnodes
            SET country = ${geo.country},
                city = ${geo.city},
                latitude = ${geo.latitude},
                longitude = ${geo.longitude},
                isp = ${geo.isp}
            WHERE id = ${pnode.id}
          `);
          updated++;
        }
      } catch (error) {
        console.error(`[Collector] Geolocation error for ${pnode.ipAddress}:`, error);
      }
    }

    const duration = Date.now() - startTime;
    console.log(`[Collector] Geolocation update complete: ${updated} updated, took ${duration}ms`);
  } catch (error) {
    console.error('[Collector] Geolocation update error:', error);
  }
}

/**
 * Update health scores for all pNodes
 */
async function updateHealthScores() {
  console.log('[Collector] Starting health score update...');
  const startTime = Date.now();

  try {
    const result = await scoringService.updateHealthScores();
    const duration = Date.now() - startTime;
    
    console.log(`[Collector] Health scores updated: ${result.updated} nodes, ${result.errors} errors, took ${duration}ms`);
    
    // Broadcast score update
    broadcastToAll({
      type: 'health_scores_updated',
      data: {
        updated: result.updated,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('[Collector] Health score update error:', error);
  }
}

/**
 * Run anomaly detection checks
 */
async function runAnomalyDetection() {
  console.log('[Collector] Running anomaly detection...');
  const startTime = Date.now();

  try {
    const anomalies = await anomalyService.runDetection();
    const duration = Date.now() - startTime;
    
    if (anomalies.length > 0) {
      console.log(`[Collector] Detected ${anomalies.length} anomalies, took ${duration}ms`);
    } else {
      console.log(`[Collector] No anomalies detected, took ${duration}ms`);
    }
  } catch (error) {
    console.error('[Collector] Anomaly detection error:', error);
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
    
    // Clear scoring cache
    scoringService.clearCache();
  } catch (error) {
    console.error('[Collector] Cleanup error:', error);
  }
}

/**
 * Start all collector jobs
 */
export function startCollectorJobs() {
  console.log('[Collector] Starting scheduled jobs...');

  // Start connection pool for smart connection management
  startConnectionPool();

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

  // Update geolocation every 15 minutes (rate-limited API)
  const geoTask = cron.schedule('*/15 * * * *', updateGeolocation, {
    scheduled: true,
    runOnInit: true, // Update geolocation on startup
  });
  scheduledTasks.push(geoTask);
  console.log('[Collector] Geolocation update scheduled: every 15 minutes');

  // Update health scores every 5 minutes
  const scoringTask = cron.schedule('*/5 * * * *', updateHealthScores, {
    scheduled: true,
    runOnInit: false, // Wait for some data before scoring
  });
  scheduledTasks.push(scoringTask);
  console.log('[Collector] Health scoring scheduled: every 5 minutes');

  // Run anomaly detection every 2 minutes
  const anomalyTask = cron.schedule('*/2 * * * *', runAnomalyDetection, {
    scheduled: true,
    runOnInit: false,
  });
  scheduledTasks.push(anomalyTask);
  console.log('[Collector] Anomaly detection scheduled: every 2 minutes');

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
  
  // Stop connection pool
  stopConnectionPool();
  
  console.log('[Collector] All jobs stopped');
}

/**
 * Manually trigger a specific job
 */
export async function triggerJob(
  jobName: 'poll' | 'discover' | 'alerts' | 'credits' | 'cleanup' | 'geolocation' | 'scoring' | 'anomaly'
) {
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
    case 'geolocation':
      await updateGeolocation();
      break;
    case 'scoring':
      await updateHealthScores();
      break;
    case 'anomaly':
      await runAnomalyDetection();
      break;
  }
}

/**
 * Get connection pool statistics
 */
export function getPoolStats() {
  return getConnectionPool().getStats();
}

/**
 * Get circuit breaker statistics
 */
export function getCircuitBreakerStats() {
  return circuitBreakerRegistry.getStats();
}

/**
 * Get all host health statuses
 */
export function getHostHealthStatuses() {
  return getConnectionPool().getAllHostHealth();
}

/**
 * Reset circuit breaker for a specific host
 */
export function resetHostCircuit(host: string, port: number) {
  getConnectionPool().resetHost(host, port);
}

/**
 * Reset all circuit breakers
 */
export function resetAllCircuits() {
  getConnectionPool().resetAll();
}

