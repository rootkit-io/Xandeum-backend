import { pgTable, text, timestamp, uuid, jsonb, boolean, integer, real, bigint, index } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

/**
 * pNodes table - Current known pNodes (upserted on each snapshot)
 * Contains only raw data from pRPC, no invented metrics
 */
export const pnodes = pgTable('pnodes', {
  id: uuid('id').primaryKey().defaultRandom(),
  pubkey: text('pubkey').notNull().unique(),
  
  // Latest observed values from most recent snapshot
  address: text('address'), // ip:port format from pRPC
  version: text('version'),
  storageCommitted: bigint('storage_committed', { mode: 'number' }), // bytes pledged
  storageUsed: bigint('storage_used', { mode: 'number' }), // bytes used
  storageUsagePercent: real('storage_usage_percent'),
  uptimeSeconds: bigint('uptime_seconds', { mode: 'number' }),
  lastSeenTimestamp: bigint('last_seen_timestamp', { mode: 'number' }), // from pRPC response
  isPublic: boolean('is_public'),
  rpcPort: integer('rpc_port'),
  
  // Geolocation (from geoip-lite lookup on address IP)
  country: text('country'), // Country code (e.g., "US", "DE")
  city: text('city'),
  region: text('region'),
  latitude: real('latitude'),
  longitude: real('longitude'),
  countryFlag: text('country_flag'), // Emoji flag
  
  // Observation tracking
  firstObservedAt: timestamp('first_observed_at', { withTimezone: true }).notNull().defaultNow(),
  lastObservedAt: timestamp('last_observed_at', { withTimezone: true }).notNull().defaultNow(),
  observationCount: integer('observation_count').notNull().default(1),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('pnodes_pubkey_idx').on(table.pubkey),
  index('pnodes_storage_committed_idx').on(table.storageCommitted),
  index('pnodes_last_observed_idx').on(table.lastObservedAt),
  index('pnodes_version_idx').on(table.version),
  index('pnodes_country_idx').on(table.country),
]);

/**
 * Snapshots table - Point-in-time network state (immutable)
 * One row per collection run
 */
export const snapshots = pgTable('snapshots', {
  id: uuid('id').primaryKey().defaultRandom(),
  takenAt: timestamp('taken_at', { withTimezone: true }).notNull().defaultNow(),
  
  // Source tracking
  sourceNode: text('source_node'), // Which seed node was queried
  
  // Summary stats
  totalPnodesObserved: integer('total_pnodes_observed').notNull().default(0),
  totalStorageCommitted: bigint('total_storage_committed', { mode: 'number' }),
  totalStorageUsed: bigint('total_storage_used', { mode: 'number' }),
  
  // Version distribution at snapshot time
  versionDistribution: jsonb('version_distribution').$type<Record<string, number>>(),
  
  // Optional: store raw response for debugging
  rawResponse: jsonb('raw_response').$type<unknown>(),
}, (table) => [
  index('snapshots_taken_at_idx').on(table.takenAt),
]);

/**
 * pNode Observations table - Per-pNode data in each snapshot
 * Enables historical time-series queries
 */
export const pnodeObservations = pgTable('pnode_observations', {
  id: uuid('id').primaryKey().defaultRandom(),
  snapshotId: uuid('snapshot_id').notNull().references(() => snapshots.id, { onDelete: 'cascade' }),
  pnodeId: uuid('pnode_id').notNull().references(() => pnodes.id, { onDelete: 'cascade' }),
  
  // Raw values at this point in time
  address: text('address'),
  version: text('version'),
  storageCommitted: bigint('storage_committed', { mode: 'number' }),
  storageUsed: bigint('storage_used', { mode: 'number' }),
  storageUsagePercent: real('storage_usage_percent'),
  uptimeSeconds: bigint('uptime_seconds', { mode: 'number' }),
  reportedLastSeen: bigint('reported_last_seen', { mode: 'number' }),
  isPublic: boolean('is_public'),
  
  observedAt: timestamp('observed_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('observations_snapshot_idx').on(table.snapshotId),
  index('observations_pnode_idx').on(table.pnodeId),
  index('observations_observed_at_idx').on(table.observedAt),
]);

/**
 * Node badges table - Achievement badges earned by nodes
 */
export const nodeBadges = pgTable('node_badges', {
  id: uuid('id').primaryKey().defaultRandom(),
  pnodeId: uuid('pnode_id').notNull().references(() => pnodes.id, { onDelete: 'cascade' }),
  
  badgeType: text('badge_type').notNull(), // stable_champion, latest_version, geographic_pioneer, uptime_hero, storage_leader
  badgeName: text('badge_name').notNull(),
  badgeDescription: text('badge_description'),
  
  earnedAt: timestamp('earned_at', { withTimezone: true }).notNull().defaultNow(),
  isActive: boolean('is_active').notNull().default(true),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('node_badges_pnode_idx').on(table.pnodeId),
  index('node_badges_type_idx').on(table.badgeType),
  index('node_badges_active_idx').on(table.isActive),
]);

/**
 * Ranking snapshots table - Historical daily rankings for trend analysis
 */
export const rankingSnapshots = pgTable('ranking_snapshots', {
  id: uuid('id').primaryKey().defaultRandom(),
  pnodeId: uuid('pnode_id').notNull().references(() => pnodes.id, { onDelete: 'cascade' }),
  
  rank: integer('rank').notNull(),
  score: integer('score').notNull(),
  
  // Snapshot date (one per day per node)
  snapshotDate: timestamp('snapshot_date', { withTimezone: true }).notNull().defaultNow(),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('ranking_snapshots_pnode_idx').on(table.pnodeId),
  index('ranking_snapshots_date_idx').on(table.snapshotDate),
  index('ranking_snapshots_rank_idx').on(table.rank),
]);

// Relations
export const pnodesRelations = relations(pnodes, ({ many }) => ({
  observations: many(pnodeObservations),
  badges: many(nodeBadges),
  rankingSnapshots: many(rankingSnapshots),
}));

export const snapshotsRelations = relations(snapshots, ({ many }) => ({
  observations: many(pnodeObservations),
}));

export const pnodeObservationsRelations = relations(pnodeObservations, ({ one }) => ({
  pnode: one(pnodes, {
    fields: [pnodeObservations.pnodeId],
    references: [pnodes.id],
  }),
  snapshot: one(snapshots, {
    fields: [pnodeObservations.snapshotId],
    references: [snapshots.id],
  }),
}));

export const nodeBadgesRelations = relations(nodeBadges, ({ one }) => ({
  pnode: one(pnodes, {
    fields: [nodeBadges.pnodeId],
    references: [pnodes.id],
  }),
}));

export const rankingSnapshotsRelations = relations(rankingSnapshots, ({ one }) => ({
  pnode: one(pnodes, {
    fields: [rankingSnapshots.pnodeId],
    references: [pnodes.id],
  }),
}));

// Type exports
export type PNode = typeof pnodes.$inferSelect;
export type NewPNode = typeof pnodes.$inferInsert;
export type Snapshot = typeof snapshots.$inferSelect;
export type NewSnapshot = typeof snapshots.$inferInsert;
export type PNodeObservation = typeof pnodeObservations.$inferSelect;
export type NewPNodeObservation = typeof pnodeObservations.$inferInsert;
export type NodeBadge = typeof nodeBadges.$inferSelect;
export type NewNodeBadge = typeof nodeBadges.$inferInsert;
export type RankingSnapshot = typeof rankingSnapshots.$inferSelect;
export type NewRankingSnapshot = typeof rankingSnapshots.$inferInsert;
