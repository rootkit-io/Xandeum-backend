/**
 * Anomaly Detection Service
 * 
 * Detects network anomalies such as:
 * - Mass offline events (many nodes going down)
 * - Performance degradation (increased response times)
 * - Storage anomalies (unusual storage changes)
 * - Version rollbacks (nodes reverting to older versions)
 */

import { sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { broadcastToAll } from '../websocket/handler.js';
import type { Anomaly, AnomalyType, AnomalySeverity } from '../prpc/types.js';

// Detection thresholds
const THRESHOLDS = {
  // Mass offline: percentage of nodes that went offline
  massOfflinePercent: 10,         // >10% of nodes offline in window
  massOfflineWindow: 5 * 60 * 1000, // 5 minute window
  
  // Performance: multiplier above average
  performanceMultiplier: 2,       // 2x above average = degraded
  
  // Storage: percentage change threshold
  storageChangePercent: 20,       // >20% change is suspicious
  
  // Cooldown to avoid duplicate alerts
  alertCooldownMs: 15 * 60 * 1000, // 15 minutes between same anomaly type
};

// In-memory storage for recent anomalies (would be in DB in production)
const recentAnomalies: Anomaly[] = [];
const MAX_ANOMALIES = 100;

// Track last alert times to avoid duplicates
const lastAlertTimes = new Map<AnomalyType, number>();

/**
 * Generate unique anomaly ID
 */
function generateAnomalyId(): string {
  return `anomaly_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Determine severity based on affected percentage
 */
function determineSeverity(affectedPercent: number): AnomalySeverity {
  if (affectedPercent >= 50) return 'critical';
  if (affectedPercent >= 25) return 'high';
  if (affectedPercent >= 10) return 'medium';
  return 'low';
}

/**
 * Anomaly Detection Service class
 */
export class AnomalyService {
  /**
   * Run all anomaly detection checks
   */
  async runDetection(): Promise<Anomaly[]> {
    console.log('[AnomalyService] Running anomaly detection...');
    const detected: Anomaly[] = [];

    try {
      // Check for mass offline events
      const massOffline = await this.detectMassOffline();
      if (massOffline) detected.push(massOffline);

      // Check for performance degradation
      const perfDegradation = await this.detectPerformanceDegradation();
      if (perfDegradation) detected.push(perfDegradation);

      // Check for storage anomalies
      const storageAnomaly = await this.detectStorageAnomaly();
      if (storageAnomaly) detected.push(storageAnomaly);

      // Check for version rollbacks
      const versionRollback = await this.detectVersionRollback();
      if (versionRollback) detected.push(versionRollback);

      // Store and broadcast anomalies
      for (const anomaly of detected) {
        this.storeAnomaly(anomaly);
        this.broadcastAnomaly(anomaly);
      }

      if (detected.length > 0) {
        console.log(`[AnomalyService] Detected ${detected.length} anomalies`);
      }
    } catch (error) {
      console.error('[AnomalyService] Error during detection:', error);
    }

    return detected;
  }

  /**
   * Detect mass offline events
   */
  private async detectMassOffline(): Promise<Anomaly | null> {
    // Check cooldown
    if (!this.checkCooldown('mass_offline')) return null;

    const windowStart = new Date(Date.now() - THRESHOLDS.massOfflineWindow);
    const windowStartStr = windowStart.toISOString();

    // Count recent offline events
    const offlineEvents = await db.execute(sql`
      SELECT COUNT(DISTINCT pnode_id) as count
      FROM pnode_events
      WHERE event_type = 'offline'
        AND occurred_at >= ${windowStartStr}
    `);

    // Get total active nodes
    const totalNodes = await db.execute(sql`
      SELECT COUNT(*) as count FROM pnodes
    `);

    const offlineEventsRow = offlineEvents[0] as { count: number } | undefined;
    const totalNodesRow = totalNodes[0] as { count: number } | undefined;
    
    const offlineCount = Number(offlineEventsRow?.count ?? 0);
    const total = Number(totalNodesRow?.count ?? 1);

    const offlinePercent = (offlineCount / total) * 100;

    if (offlinePercent >= THRESHOLDS.massOfflinePercent) {
      // Get affected node IDs
      const affectedNodes = await db.execute(sql`
        SELECT DISTINCT pnode_id
        FROM pnode_events
        WHERE event_type = 'offline'
          AND occurred_at >= ${windowStartStr}
        LIMIT 50
      `);

      const nodeIds = (affectedNodes as unknown as { pnode_id: string }[]).map(n => n.pnode_id);

      this.updateCooldown('mass_offline');

      return {
        id: generateAnomalyId(),
        type: 'mass_offline',
        severity: determineSeverity(offlinePercent),
        affectedNodes: nodeIds,
        affectedCount: offlineCount,
        description: `${offlineCount} nodes (${offlinePercent.toFixed(1)}%) went offline in the last 5 minutes`,
        metadata: {
          offlinePercent,
          windowMs: THRESHOLDS.massOfflineWindow,
        },
        detectedAt: new Date(),
        resolvedAt: null,
        isActive: true,
      };
    }

    return null;
  }

  /**
   * Detect performance degradation
   */
  private async detectPerformanceDegradation(): Promise<Anomaly | null> {
    if (!this.checkCooldown('performance_degradation')) return null;

    // Get average response times over the last hour vs last 24 hours
    const recentStats = await db.execute(sql`
      WITH recent AS (
        SELECT AVG(cpu_usage) as avg_cpu
        FROM pnode_stats
        WHERE recorded_at >= NOW() - INTERVAL '1 hour'
      ),
      baseline AS (
        SELECT AVG(cpu_usage) as avg_cpu
        FROM pnode_stats
        WHERE recorded_at >= NOW() - INTERVAL '24 hours'
          AND recorded_at < NOW() - INTERVAL '1 hour'
      )
      SELECT 
        recent.avg_cpu as recent_avg,
        baseline.avg_cpu as baseline_avg
      FROM recent, baseline
    `);

    const row = recentStats[0] as { recent_avg: number | null; baseline_avg: number | null } | undefined;
    const recentAvg = row?.recent_avg ?? 0;
    const baselineAvg = row?.baseline_avg ?? 0;

    if (baselineAvg > 0 && recentAvg > baselineAvg * THRESHOLDS.performanceMultiplier) {
      this.updateCooldown('performance_degradation');

      const degradationPercent = ((recentAvg - baselineAvg) / baselineAvg) * 100;

      return {
        id: generateAnomalyId(),
        type: 'performance_degradation',
        severity: degradationPercent > 200 ? 'high' : 'medium',
        affectedNodes: [],
        affectedCount: 0,
        description: `Network CPU usage increased ${degradationPercent.toFixed(0)}% above baseline`,
        metadata: {
          recentAvg,
          baselineAvg,
          degradationPercent,
        },
        detectedAt: new Date(),
        resolvedAt: null,
        isActive: true,
      };
    }

    return null;
  }

  /**
   * Detect storage anomalies
   */
  private async detectStorageAnomaly(): Promise<Anomaly | null> {
    if (!this.checkCooldown('storage_anomaly')) return null;

    // Find nodes with significant storage changes
    const storageChanges = await db.execute(sql`
      WITH recent_storage AS (
        SELECT DISTINCT ON (pnode_id)
          pnode_id,
          used_storage as current_storage,
          recorded_at
        FROM pnode_stats
        ORDER BY pnode_id, recorded_at DESC
      ),
      previous_storage AS (
        SELECT DISTINCT ON (pnode_id)
          pnode_id,
          used_storage as prev_storage
        FROM pnode_stats
        WHERE recorded_at < NOW() - INTERVAL '1 hour'
        ORDER BY pnode_id, recorded_at DESC
      )
      SELECT 
        r.pnode_id,
        r.current_storage,
        p.prev_storage,
        CASE WHEN p.prev_storage > 0 
          THEN ((r.current_storage - p.prev_storage) / p.prev_storage * 100)
          ELSE 0 
        END as change_percent
      FROM recent_storage r
      JOIN previous_storage p ON r.pnode_id = p.pnode_id
      WHERE ABS(CASE WHEN p.prev_storage > 0 
        THEN ((r.current_storage - p.prev_storage) / p.prev_storage * 100)
        ELSE 0 
      END) > ${THRESHOLDS.storageChangePercent}
    `);

    if ((storageChanges as unknown[]).length > 0) {
      const affectedNodes = (storageChanges as unknown as { pnode_id: string }[]).map(n => n.pnode_id);
      
      this.updateCooldown('storage_anomaly');

      return {
        id: generateAnomalyId(),
        type: 'storage_anomaly',
        severity: affectedNodes.length > 5 ? 'medium' : 'low',
        affectedNodes,
        affectedCount: affectedNodes.length,
        description: `${affectedNodes.length} nodes had significant storage changes (>${THRESHOLDS.storageChangePercent}%)`,
        metadata: {
          thresholdPercent: THRESHOLDS.storageChangePercent,
        },
        detectedAt: new Date(),
        resolvedAt: null,
        isActive: true,
      };
    }

    return null;
  }

  /**
   * Detect version rollbacks
   */
  private async detectVersionRollback(): Promise<Anomaly | null> {
    if (!this.checkCooldown('version_rollback')) return null;

    // Find recent version change events that might be rollbacks
    const versionChanges = await db.execute(sql`
      SELECT pnode_id, previous_value, new_value
      FROM pnode_events
      WHERE event_type = 'version_change'
        AND occurred_at >= NOW() - INTERVAL '1 hour'
        AND previous_value IS NOT NULL
        AND new_value IS NOT NULL
    `);

    // Simple rollback detection: new version is "less than" previous
    // This is a simplified check - real version comparison would be more complex
    const rollbacks = (versionChanges as unknown as { pnode_id: string; previous_value: string; new_value: string }[])
      .filter(v => v.new_value < v.previous_value);

    if (rollbacks.length > 0) {
      const affectedNodes = rollbacks.map(r => r.pnode_id);
      
      this.updateCooldown('version_rollback');

      return {
        id: generateAnomalyId(),
        type: 'version_rollback',
        severity: rollbacks.length > 3 ? 'medium' : 'low',
        affectedNodes,
        affectedCount: rollbacks.length,
        description: `${rollbacks.length} nodes appear to have rolled back to older versions`,
        metadata: {
          rollbacks: rollbacks.map(r => ({
            from: r.previous_value,
            to: r.new_value,
          })),
        },
        detectedAt: new Date(),
        resolvedAt: null,
        isActive: true,
      };
    }

    return null;
  }

  /**
   * Check if we're still in cooldown for an anomaly type
   */
  private checkCooldown(type: AnomalyType): boolean {
    const lastAlert = lastAlertTimes.get(type);
    if (!lastAlert) return true;
    return Date.now() - lastAlert >= THRESHOLDS.alertCooldownMs;
  }

  /**
   * Update cooldown timestamp for an anomaly type
   */
  private updateCooldown(type: AnomalyType): void {
    lastAlertTimes.set(type, Date.now());
  }

  /**
   * Store anomaly in memory (and would store in DB)
   */
  private storeAnomaly(anomaly: Anomaly): void {
    recentAnomalies.unshift(anomaly);
    if (recentAnomalies.length > MAX_ANOMALIES) {
      recentAnomalies.pop();
    }
  }

  /**
   * Broadcast anomaly to WebSocket clients
   */
  private broadcastAnomaly(anomaly: Anomaly): void {
    broadcastToAll({
      type: 'anomaly_detected',
      data: {
        id: anomaly.id,
        type: anomaly.type,
        severity: anomaly.severity,
        description: anomaly.description,
        affectedCount: anomaly.affectedCount,
        detectedAt: anomaly.detectedAt,
      },
    });
  }

  /**
   * Get recent anomalies
   */
  getRecentAnomalies(limit = 50): Anomaly[] {
    return recentAnomalies.slice(0, limit);
  }

  /**
   * Get active anomalies
   */
  getActiveAnomalies(): Anomaly[] {
    return recentAnomalies.filter(a => a.isActive);
  }

  /**
   * Resolve an anomaly
   */
  resolveAnomaly(id: string): boolean {
    const anomaly = recentAnomalies.find(a => a.id === id);
    if (anomaly) {
      anomaly.isActive = false;
      anomaly.resolvedAt = new Date();
      return true;
    }
    return false;
  }

  /**
   * Get anomaly statistics
   */
  getStats(): {
    total: number;
    active: number;
    byType: Record<AnomalyType, number>;
    bySeverity: Record<AnomalySeverity, number>;
  } {
    const byType: Record<AnomalyType, number> = {
      mass_offline: 0,
      performance_degradation: 0,
      storage_anomaly: 0,
      version_rollback: 0,
      network_partition: 0,
      resource_exhaustion: 0,
    };

    const bySeverity: Record<AnomalySeverity, number> = {
      low: 0,
      medium: 0,
      high: 0,
      critical: 0,
    };

    for (const anomaly of recentAnomalies) {
      byType[anomaly.type]++;
      bySeverity[anomaly.severity]++;
    }

    return {
      total: recentAnomalies.length,
      active: recentAnomalies.filter(a => a.isActive).length,
      byType,
      bySeverity,
    };
  }
}

// Singleton instance
export const anomalyService = new AnomalyService();
