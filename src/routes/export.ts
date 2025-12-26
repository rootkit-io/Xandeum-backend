import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { db } from '../db/index.js';
import { pnodes, snapshots, pnodeObservations } from '../db/schema.js';
import { desc, eq, gte, and } from 'drizzle-orm';

const exportQuerySchema = z.object({
  format: z.enum(['json', 'csv']).default('json'),
  limit: z.coerce.number().min(1).max(10000).default(1000),
});

const periodQuerySchema = z.object({
  period: z.enum(['24h', '7d', '30d', '90d']).optional().default('7d'),
  format: z.enum(['json', 'csv']).default('json'),
});

/**
 * Convert array of objects to CSV string
 */
function toCSV(data: Record<string, unknown>[]): string {
  if (data.length === 0) return '';

  const firstRow = data[0];
  if (!firstRow) return '';
  const headers = Object.keys(firstRow);
  const csvRows = [headers.join(',')];

  for (const row of data) {
    const values = headers.map((header) => {
      const value = row[header];
      if (value === null || value === undefined) return '';
      if (typeof value === 'string' && (value.includes(',') || value.includes('"') || value.includes('\n'))) {
        return `"${value.replace(/"/g, '""')}"`;
      }
      if (value instanceof Date) {
        return value.toISOString();
      }
      return String(value);
    });
    csvRows.push(values.join(','));
  }

  return csvRows.join('\n');
}

export const exportRoutes: FastifyPluginAsync = async (app) => {
  /**
   * GET /api/export/pnodes - Export all pNodes
   */
  app.get('/pnodes', async (request, reply) => {
    const { format, limit } = exportQuerySchema.parse(request.query);

    const data = await db
      .select({
        pubkey: pnodes.pubkey,
        address: pnodes.address,
        version: pnodes.version,
        storage_committed: pnodes.storageCommitted,
        storage_used: pnodes.storageUsed,
        storage_usage_percent: pnodes.storageUsagePercent,
        uptime_seconds: pnodes.uptimeSeconds,
        is_public: pnodes.isPublic,
        rpc_port: pnodes.rpcPort,
        country: pnodes.country,
        city: pnodes.city,
        latitude: pnodes.latitude,
        longitude: pnodes.longitude,
        first_observed_at: pnodes.firstObservedAt,
        last_observed_at: pnodes.lastObservedAt,
        observation_count: pnodes.observationCount,
      })
      .from(pnodes)
      .orderBy(desc(pnodes.storageCommitted))
      .limit(limit);

    if (format === 'csv') {
      const csv = toCSV(data as unknown as Record<string, unknown>[]);
      return reply
        .header('Content-Type', 'text/csv')
        .header('Content-Disposition', `attachment; filename="pnodes_${new Date().toISOString().split('T')[0]}.csv"`)
        .send(csv);
    }

    return reply.send({
      exported_at: new Date().toISOString(),
      count: data.length,
      data,
    });
  });

  /**
   * GET /api/export/ranking - Export ranking by storage committed
   */
  app.get('/ranking', async (request, reply) => {
    const { format, limit } = exportQuerySchema.parse(request.query);

    const data = await db
      .select({
        pubkey: pnodes.pubkey,
        storage_committed: pnodes.storageCommitted,
        storage_used: pnodes.storageUsed,
        uptime_seconds: pnodes.uptimeSeconds,
        version: pnodes.version,
        is_public: pnodes.isPublic,
        observation_count: pnodes.observationCount,
        last_observed_at: pnodes.lastObservedAt,
      })
      .from(pnodes)
      .orderBy(desc(pnodes.storageCommitted))
      .limit(limit);

    const ranked = data.map((node, index) => ({
      rank: index + 1,
      ...node,
      storage_committed_gb: Math.round((node.storage_committed || 0) / 1e9),
      uptime_days: Math.round((node.uptime_seconds || 0) / 86400 * 10) / 10,
    }));

    if (format === 'csv') {
      const csv = toCSV(ranked as unknown as Record<string, unknown>[]);
      return reply
        .header('Content-Type', 'text/csv')
        .header('Content-Disposition', `attachment; filename="ranking_${new Date().toISOString().split('T')[0]}.csv"`)
        .send(csv);
    }

    return reply.send({
      exported_at: new Date().toISOString(),
      count: ranked.length,
      data: ranked,
    });
  });

  /**
   * GET /api/export/snapshots - Export snapshot history
   */
  app.get('/snapshots', async (request, reply) => {
    const { period, format } = periodQuerySchema.parse(request.query);

    const periodMs = {
      '24h': 24 * 60 * 60 * 1000,
      '7d': 7 * 24 * 60 * 60 * 1000,
      '30d': 30 * 24 * 60 * 60 * 1000,
      '90d': 90 * 24 * 60 * 60 * 1000,
    }[period];
    const startTime = new Date(Date.now() - periodMs);

    const data = await db
      .select({
        id: snapshots.id,
        taken_at: snapshots.takenAt,
        source_node: snapshots.sourceNode,
        total_pnodes_observed: snapshots.totalPnodesObserved,
        total_storage_committed: snapshots.totalStorageCommitted,
        total_storage_used: snapshots.totalStorageUsed,
      })
      .from(snapshots)
      .where(gte(snapshots.takenAt, startTime))
      .orderBy(desc(snapshots.takenAt));

    if (format === 'csv') {
      const csv = toCSV(data as unknown as Record<string, unknown>[]);
      return reply
        .header('Content-Type', 'text/csv')
        .header('Content-Disposition', `attachment; filename="snapshots_${period}.csv"`)
        .send(csv);
    }

    return reply.send({
      exported_at: new Date().toISOString(),
      period,
      count: data.length,
      data,
    });
  });

  /**
   * GET /api/export/pnodes/:pubkey/history - Export observation history for a pNode
   */
  app.get('/pnodes/:pubkey/history', async (request, reply) => {
    const { pubkey } = request.params as { pubkey: string };
    const { period, format } = periodQuerySchema.parse(request.query);

    // Find the pNode
    const [node] = await db.select()
      .from(pnodes)
      .where(eq(pnodes.pubkey, pubkey))
      .limit(1);

    if (!node) {
      return reply.status(404).send({ error: 'pNode not found' });
    }

    const periodMs = {
      '24h': 24 * 60 * 60 * 1000,
      '7d': 7 * 24 * 60 * 60 * 1000,
      '30d': 30 * 24 * 60 * 60 * 1000,
      '90d': 90 * 24 * 60 * 60 * 1000,
    }[period];
    const startTime = new Date(Date.now() - periodMs);

    const data = await db
      .select({
        observed_at: pnodeObservations.observedAt,
        version: pnodeObservations.version,
        storage_committed: pnodeObservations.storageCommitted,
        storage_used: pnodeObservations.storageUsed,
        uptime_seconds: pnodeObservations.uptimeSeconds,
        is_public: pnodeObservations.isPublic,
      })
      .from(pnodeObservations)
      .where(and(
        eq(pnodeObservations.pnodeId, node.id),
        gte(pnodeObservations.observedAt, startTime),
      ))
      .orderBy(desc(pnodeObservations.observedAt));

    if (format === 'csv') {
      const csv = toCSV(data as unknown as Record<string, unknown>[]);
      return reply
        .header('Content-Type', 'text/csv')
        .header('Content-Disposition', `attachment; filename="pnode_${pubkey.slice(0, 8)}_history.csv"`)
        .send(csv);
    }

    return reply.send({
      pubkey,
      exported_at: new Date().toISOString(),
      period,
      count: data.length,
      data,
    });
  });
};
