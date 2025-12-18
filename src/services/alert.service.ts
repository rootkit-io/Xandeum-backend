import { eq, and, desc, sql } from 'drizzle-orm';
import {
  db,
  alerts,
  alertNotifications,
  pnodes,
  pnodeStats,
  type Alert,
  type NewAlert,
  type AlertNotification,
} from '../db/index.js';

export interface AlertRule {
  name: string;
  description?: string;
  metricType: 'cpu_usage' | 'memory_usage' | 'disk_usage' | 'peers_count' | 'status';
  condition: 'gt' | 'lt' | 'eq' | 'neq';
  threshold?: number;
  thresholdText?: string;
  pnodeId?: string;  // null means apply to all
}

export interface AlertCheckResult {
  alertId: string;
  pnodeId: string;
  triggered: boolean;
  currentValue: string;
  message: string;
}

// Event emitter for real-time notifications
type AlertListener = (notification: AlertNotification & { pnode: { pubkey: string; ipAddress: string | null } }) => void;
const alertListeners: Set<AlertListener> = new Set();

export class AlertService {
  /**
   * Create a new alert rule
   */
  async createAlert(rule: AlertRule): Promise<Alert> {
    const [alert] = await db
      .insert(alerts)
      .values({
        name: rule.name,
        description: rule.description ?? null,
        metricType: rule.metricType,
        condition: rule.condition,
        threshold: rule.threshold ?? null,
        thresholdText: rule.thresholdText ?? null,
        pnodeId: rule.pnodeId ?? null,
      })
      .returning();

    return alert!;
  }

  /**
   * Get all alerts
   */
  async getAlerts(activeOnly: boolean = false): Promise<Alert[]> {
    const conditions = activeOnly ? eq(alerts.isActive, true) : undefined;

    const result = await db
      .select()
      .from(alerts)
      .where(conditions)
      .orderBy(desc(alerts.createdAt));

    return result;
  }

  /**
   * Get alert by ID
   */
  async getAlertById(id: string): Promise<Alert | null> {
    const [alert] = await db.select().from(alerts).where(eq(alerts.id, id)).limit(1);
    return alert ?? null;
  }

  /**
   * Update an alert
   */
  async updateAlert(id: string, updates: Partial<AlertRule> & { isActive?: boolean }): Promise<Alert | null> {
    const [updated] = await db
      .update(alerts)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(eq(alerts.id, id))
      .returning();

    return updated ?? null;
  }

  /**
   * Delete an alert
   */
  async deleteAlert(id: string): Promise<boolean> {
    const result = await db.delete(alerts).where(eq(alerts.id, id)).returning();
    return result.length > 0;
  }

  /**
   * Get notifications for an alert or all alerts
   */
  async getNotifications(options: {
    alertId?: string;
    unreadOnly?: boolean;
    limit?: number;
  } = {}): Promise<(AlertNotification & { pnode: { pubkey: string; ipAddress: string | null } })[]> {
    const { alertId, unreadOnly = false, limit = 50 } = options;

    const conditions = [];
    if (alertId) {
      conditions.push(eq(alertNotifications.alertId, alertId));
    }
    if (unreadOnly) {
      conditions.push(eq(alertNotifications.isRead, false));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const result = await db
      .select({
        notification: alertNotifications,
        pnode: {
          pubkey: pnodes.pubkey,
          ipAddress: pnodes.ipAddress,
        },
      })
      .from(alertNotifications)
      .leftJoin(pnodes, eq(alertNotifications.pnodeId, pnodes.id))
      .where(whereClause)
      .orderBy(desc(alertNotifications.triggeredAt))
      .limit(limit);

    return result.map((r) => ({
      ...r.notification,
      pnode: r.pnode ?? { pubkey: 'unknown', ipAddress: null },
    }));
  }

  /**
   * Mark notifications as read
   */
  async markAsRead(notificationIds: string[]): Promise<void> {
    await db
      .update(alertNotifications)
      .set({ isRead: true })
      .where(sql`${alertNotifications.id} = ANY(${notificationIds})`);
  }

  /**
   * Check all active alerts against current data
   */
  async checkAlerts(): Promise<AlertCheckResult[]> {
    const activeAlerts = await this.getAlerts(true);
    const results: AlertCheckResult[] = [];

    for (const alert of activeAlerts) {
      const checkResults = await this.checkSingleAlert(alert);
      results.push(...checkResults);
    }

    return results;
  }

  /**
   * Check a single alert against current data
   */
  private async checkSingleAlert(alert: Alert): Promise<AlertCheckResult[]> {
    const results: AlertCheckResult[] = [];

    // Get pNodes to check (specific one or all)
    const pnodesToCheck = alert.pnodeId
      ? await db.select().from(pnodes).where(eq(pnodes.id, alert.pnodeId))
      : await db.select().from(pnodes);

    for (const pnode of pnodesToCheck) {
      const checkResult = await this.evaluateAlert(alert, pnode.id);

      if (checkResult.triggered) {
        // Create notification
        const [notification] = await db
          .insert(alertNotifications)
          .values({
            alertId: alert.id,
            pnodeId: pnode.id,
            currentValue: checkResult.currentValue,
            message: checkResult.message,
          })
          .returning();

        // Update alert trigger count
        await db
          .update(alerts)
          .set({
            lastTriggeredAt: new Date(),
            triggerCount: sql`${alerts.triggerCount} + 1`,
          })
          .where(eq(alerts.id, alert.id));

        // Notify listeners
        this.notifyListeners({
          ...notification!,
          pnode: { pubkey: pnode.pubkey, ipAddress: pnode.ipAddress },
        });
      }

      results.push({
        alertId: alert.id,
        pnodeId: pnode.id,
        ...checkResult,
      });
    }

    return results;
  }

  /**
   * Evaluate an alert condition for a specific pNode
   */
  private async evaluateAlert(
    alert: Alert,
    pnodeId: string
  ): Promise<{ triggered: boolean; currentValue: string; message: string }> {
    // Handle status alerts
    if (alert.metricType === 'status') {
      const [pnode] = await db.select().from(pnodes).where(eq(pnodes.id, pnodeId)).limit(1);

      if (!pnode) {
        return { triggered: false, currentValue: 'unknown', message: 'pNode not found' };
      }

      const matches = this.compareValues(pnode.status, alert.thresholdText ?? '', alert.condition);

      return {
        triggered: matches,
        currentValue: pnode.status,
        message: matches
          ? `pNode status is ${pnode.status} (alert condition: ${alert.condition} ${alert.thresholdText})`
          : '',
      };
    }

    // Handle metric alerts - get latest stats
    const [latestStats] = await db
      .select()
      .from(pnodeStats)
      .where(eq(pnodeStats.pnodeId, pnodeId))
      .orderBy(desc(pnodeStats.recordedAt))
      .limit(1);

    if (!latestStats) {
      return { triggered: false, currentValue: 'no data', message: 'No stats available' };
    }

    let currentValue: number | null = null;
    switch (alert.metricType) {
      case 'cpu_usage':
        currentValue = latestStats.cpuUsage;
        break;
      case 'memory_usage':
        currentValue = latestStats.memoryUsage;
        break;
      case 'disk_usage':
        currentValue = latestStats.diskUsage;
        break;
      case 'peers_count':
        currentValue = latestStats.peersCount;
        break;
    }

    if (currentValue === null) {
      return { triggered: false, currentValue: 'null', message: 'Metric value is null' };
    }

    const triggered = this.compareValues(currentValue, alert.threshold ?? 0, alert.condition);

    return {
      triggered,
      currentValue: currentValue.toString(),
      message: triggered
        ? `${alert.metricType} is ${currentValue} (threshold: ${alert.condition} ${alert.threshold})`
        : '',
    };
  }

  /**
   * Compare values based on condition
   */
  private compareValues(current: number | string, threshold: number | string, condition: string): boolean {
    switch (condition) {
      case 'gt':
        return Number(current) > Number(threshold);
      case 'lt':
        return Number(current) < Number(threshold);
      case 'eq':
        return current === threshold || current.toString() === threshold.toString();
      case 'neq':
        return current !== threshold && current.toString() !== threshold.toString();
      default:
        return false;
    }
  }

  /**
   * Subscribe to alert notifications
   */
  subscribe(listener: AlertListener): () => void {
    alertListeners.add(listener);
    return () => alertListeners.delete(listener);
  }

  /**
   * Notify all listeners of a new alert
   */
  private notifyListeners(notification: AlertNotification & { pnode: { pubkey: string; ipAddress: string | null } }) {
    for (const listener of alertListeners) {
      try {
        listener(notification);
      } catch (err) {
        console.error('Alert listener error:', err);
      }
    }
  }

  /**
   * Get unread notification count
   */
  async getUnreadCount(): Promise<number> {
    const [result] = await db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(alertNotifications)
      .where(eq(alertNotifications.isRead, false));

    return result?.count ?? 0;
  }
}

export const alertService = new AlertService();

