import { pgTable, text, timestamp, uuid, jsonb, boolean, integer, real, index } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// pNodes table - stores pNode identity and metadata
export const pnodes = pgTable('pnodes', {
  id: uuid('id').primaryKey().defaultRandom(),
  pubkey: text('pubkey').notNull().unique(),
  ipAddress: text('ip_address'),
  port: integer('port'),
  version: text('version'),
  status: text('status').notNull().default('unknown'), // online, offline, unknown
  // Credits from pod credits API
  credits: integer('credits').default(0),
  creditsRank: integer('credits_rank'),
  creditsUpdatedAt: timestamp('credits_updated_at', { withTimezone: true }),
  // Uptime tracking
  uptimePercentage: real('uptime_percentage').default(0),
  totalChecks: integer('total_checks').default(0),
  successfulChecks: integer('successful_checks').default(0),
  // Geolocation data
  country: text('country'),
  city: text('city'),
  latitude: real('latitude'),
  longitude: real('longitude'),
  isp: text('isp'),
  // Health scoring
  healthScore: integer('health_score'),
  avgResponseTime: real('avg_response_time'),
  // Timestamps
  firstSeenAt: timestamp('first_seen_at', { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
  metadata: jsonb('metadata').$type<Record<string, unknown>>(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('pnodes_pubkey_idx').on(table.pubkey),
  index('pnodes_status_idx').on(table.status),
  index('pnodes_last_seen_idx').on(table.lastSeenAt),
  index('pnodes_credits_idx').on(table.credits),
  index('pnodes_credits_rank_idx').on(table.creditsRank),
  index('pnodes_country_idx').on(table.country),
  index('pnodes_health_score_idx').on(table.healthScore),
]);

// pNode stats table - time-series data for pNode metrics
export const pnodeStats = pgTable('pnode_stats', {
  id: uuid('id').primaryKey().defaultRandom(),
  pnodeId: uuid('pnode_id').notNull().references(() => pnodes.id, { onDelete: 'cascade' }),
  // System metrics
  cpuUsage: real('cpu_usage'),
  memoryUsage: real('memory_usage'),
  diskUsage: real('disk_usage'),
  // Storage metrics
  totalStorage: real('total_storage'), // in GB
  usedStorage: real('used_storage'),   // in GB
  filesCount: integer('files_count'),
  // Network metrics
  bytesReceived: real('bytes_received'),
  bytesSent: real('bytes_sent'),
  peersCount: integer('peers_count'),
  // Additional stats
  uptimeSeconds: integer('uptime_seconds'),
  requestsHandled: integer('requests_handled'),
  rawStats: jsonb('raw_stats').$type<Record<string, unknown>>(),
  recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('pnode_stats_pnode_id_idx').on(table.pnodeId),
  index('pnode_stats_recorded_at_idx').on(table.recordedAt),
]);

// pNode events table - status changes and significant events
export const pnodeEvents = pgTable('pnode_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  pnodeId: uuid('pnode_id').notNull().references(() => pnodes.id, { onDelete: 'cascade' }),
  eventType: text('event_type').notNull(), // online, offline, version_change, threshold_exceeded
  previousValue: text('previous_value'),
  newValue: text('new_value'),
  description: text('description'),
  metadata: jsonb('metadata').$type<Record<string, unknown>>(),
  occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('pnode_events_pnode_id_idx').on(table.pnodeId),
  index('pnode_events_type_idx').on(table.eventType),
  index('pnode_events_occurred_at_idx').on(table.occurredAt),
]);

// Alerts table - user-configured alert rules
export const alerts = pgTable('alerts', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  description: text('description'),
  metricType: text('metric_type').notNull(), // cpu_usage, memory_usage, disk_usage, peers_count, status
  condition: text('condition').notNull(),    // gt, lt, eq, neq
  threshold: real('threshold'),
  thresholdText: text('threshold_text'),     // for status comparisons
  pnodeId: uuid('pnode_id').references(() => pnodes.id, { onDelete: 'cascade' }), // null means all pNodes
  isActive: boolean('is_active').notNull().default(true),
  lastTriggeredAt: timestamp('last_triggered_at', { withTimezone: true }),
  triggerCount: integer('trigger_count').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('alerts_active_idx').on(table.isActive),
  index('alerts_metric_type_idx').on(table.metricType),
]);

// Credits history table - track credit changes over time
export const creditsHistory = pgTable('credits_history', {
  id: uuid('id').primaryKey().defaultRandom(),
  pnodeId: uuid('pnode_id').notNull().references(() => pnodes.id, { onDelete: 'cascade' }),
  credits: integer('credits').notNull(),
  previousCredits: integer('previous_credits'),
  creditsChange: integer('credits_change'),
  rank: integer('rank'),
  recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('credits_history_pnode_id_idx').on(table.pnodeId),
  index('credits_history_recorded_at_idx').on(table.recordedAt),
  index('credits_history_credits_idx').on(table.credits),
]);

// Alert notifications table - triggered alert instances
export const alertNotifications = pgTable('alert_notifications', {
  id: uuid('id').primaryKey().defaultRandom(),
  alertId: uuid('alert_id').notNull().references(() => alerts.id, { onDelete: 'cascade' }),
  pnodeId: uuid('pnode_id').notNull().references(() => pnodes.id, { onDelete: 'cascade' }),
  currentValue: text('current_value').notNull(),
  message: text('message').notNull(),
  isRead: boolean('is_read').notNull().default(false),
  triggeredAt: timestamp('triggered_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('alert_notifications_alert_id_idx').on(table.alertId),
  index('alert_notifications_read_idx').on(table.isRead),
  index('alert_notifications_triggered_at_idx').on(table.triggeredAt),
]);

// Anomalies table - detected network anomalies
export const anomalies = pgTable('anomalies', {
  id: uuid('id').primaryKey().defaultRandom(),
  type: text('type').notNull(), // mass_offline, performance_degradation, storage_anomaly, version_rollback
  severity: text('severity').notNull(), // low, medium, high, critical
  affectedNodes: integer('affected_nodes'),
  description: text('description'),
  metadata: jsonb('metadata').$type<Record<string, unknown>>(),
  isActive: boolean('is_active').notNull().default(true),
  detectedAt: timestamp('detected_at', { withTimezone: true }).notNull().defaultNow(),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
}, (table) => [
  index('anomalies_type_idx').on(table.type),
  index('anomalies_severity_idx').on(table.severity),
  index('anomalies_active_idx').on(table.isActive),
  index('anomalies_detected_at_idx').on(table.detectedAt),
]);

// Relations
export const pnodesRelations = relations(pnodes, ({ many }) => ({
  stats: many(pnodeStats),
  events: many(pnodeEvents),
  alerts: many(alerts),
  notifications: many(alertNotifications),
  creditsHistory: many(creditsHistory),
}));

export const creditsHistoryRelations = relations(creditsHistory, ({ one }) => ({
  pnode: one(pnodes, {
    fields: [creditsHistory.pnodeId],
    references: [pnodes.id],
  }),
}));

export const pnodeStatsRelations = relations(pnodeStats, ({ one }) => ({
  pnode: one(pnodes, {
    fields: [pnodeStats.pnodeId],
    references: [pnodes.id],
  }),
}));

export const pnodeEventsRelations = relations(pnodeEvents, ({ one }) => ({
  pnode: one(pnodes, {
    fields: [pnodeEvents.pnodeId],
    references: [pnodes.id],
  }),
}));

export const alertsRelations = relations(alerts, ({ one, many }) => ({
  pnode: one(pnodes, {
    fields: [alerts.pnodeId],
    references: [pnodes.id],
  }),
  notifications: many(alertNotifications),
}));

export const alertNotificationsRelations = relations(alertNotifications, ({ one }) => ({
  alert: one(alerts, {
    fields: [alertNotifications.alertId],
    references: [alerts.id],
  }),
  pnode: one(pnodes, {
    fields: [alertNotifications.pnodeId],
    references: [pnodes.id],
  }),
}));

// Type exports
export type PNode = typeof pnodes.$inferSelect;
export type NewPNode = typeof pnodes.$inferInsert;
export type PNodeStats = typeof pnodeStats.$inferSelect;
export type NewPNodeStats = typeof pnodeStats.$inferInsert;
export type PNodeEvent = typeof pnodeEvents.$inferSelect;
export type NewPNodeEvent = typeof pnodeEvents.$inferInsert;
export type Alert = typeof alerts.$inferSelect;
export type NewAlert = typeof alerts.$inferInsert;
export type AlertNotification = typeof alertNotifications.$inferSelect;
export type NewAlertNotification = typeof alertNotifications.$inferInsert;
export type CreditsHistory = typeof creditsHistory.$inferSelect;
export type NewCreditsHistory = typeof creditsHistory.$inferInsert;
export type AnomalyRecord = typeof anomalies.$inferSelect;
export type NewAnomalyRecord = typeof anomalies.$inferInsert;

