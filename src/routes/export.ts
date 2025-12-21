import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { db, pnodes, pnodeStats, creditsHistory } from '../db/index.js';
import { desc, eq, gte, lte, and, sql } from 'drizzle-orm';

// Request schemas
const exportQuerySchema = z.object({
  format: z.enum(['json', 'csv']).default('json'),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  limit: z.coerce.number().min(1).max(10000).default(1000),
});

const idParamSchema = z.object({
  id: z.string().uuid(),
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
  // GET /api/export/pnodes - Export all pNodes
  app.get('/pnodes', async (request, reply) => {
    const { format, limit } = exportQuerySchema.parse(request.query);

    const data = await db
      .select({
        pubkey: pnodes.pubkey,
        ipAddress: pnodes.ipAddress,
        port: pnodes.port,
        version: pnodes.version,
        status: pnodes.status,
        credits: pnodes.credits,
        creditsRank: pnodes.creditsRank,
        uptimePercentage: pnodes.uptimePercentage,
        totalChecks: pnodes.totalChecks,
        successfulChecks: pnodes.successfulChecks,
        firstSeenAt: pnodes.firstSeenAt,
        lastSeenAt: pnodes.lastSeenAt,
      })
      .from(pnodes)
      .orderBy(desc(pnodes.credits))
      .limit(limit);

    if (format === 'csv') {
      const csv = toCSV(data as unknown as Record<string, unknown>[]);
      return reply
        .header('Content-Type', 'text/csv')
        .header('Content-Disposition', `attachment; filename="pnodes_${new Date().toISOString().split('T')[0]}.csv"`)
        .send(csv);
    }

    return reply.send({
      exportedAt: new Date().toISOString(),
      count: data.length,
      data,
    });
  });

  // GET /api/export/leaderboard - Export credits leaderboard
  app.get('/leaderboard', async (request, reply) => {
    const { format, limit } = exportQuerySchema.parse(request.query);

    const data = await db
      .select({
        rank: pnodes.creditsRank,
        pubkey: pnodes.pubkey,
        credits: pnodes.credits,
        uptimePercentage: pnodes.uptimePercentage,
        status: pnodes.status,
        version: pnodes.version,
      })
      .from(pnodes)
      .where(sql`${pnodes.credits} IS NOT NULL AND ${pnodes.credits} > 0`)
      .orderBy(desc(pnodes.credits))
      .limit(limit);

    if (format === 'csv') {
      const csv = toCSV(data as unknown as Record<string, unknown>[]);
      return reply
        .header('Content-Type', 'text/csv')
        .header('Content-Disposition', `attachment; filename="leaderboard_${new Date().toISOString().split('T')[0]}.csv"`)
        .send(csv);
    }

    return reply.send({
      exportedAt: new Date().toISOString(),
      count: data.length,
      data,
    });
  });

  // GET /api/export/pnodes/:id/stats - Export stats for a specific pNode
  app.get('/pnodes/:id/stats', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const { format, from, to, limit } = exportQuerySchema.parse(request.query);

    const conditions = [eq(pnodeStats.pnodeId, id)];
    if (from) {
      conditions.push(gte(pnodeStats.recordedAt, new Date(from)));
    }
    if (to) {
      conditions.push(lte(pnodeStats.recordedAt, new Date(to)));
    }

    const data = await db
      .select({
        recordedAt: pnodeStats.recordedAt,
        cpuUsage: pnodeStats.cpuUsage,
        memoryUsage: pnodeStats.memoryUsage,
        diskUsage: pnodeStats.diskUsage,
        totalStorage: pnodeStats.totalStorage,
        usedStorage: pnodeStats.usedStorage,
        filesCount: pnodeStats.filesCount,
        bytesReceived: pnodeStats.bytesReceived,
        bytesSent: pnodeStats.bytesSent,
        peersCount: pnodeStats.peersCount,
        uptimeSeconds: pnodeStats.uptimeSeconds,
        requestsHandled: pnodeStats.requestsHandled,
      })
      .from(pnodeStats)
      .where(and(...conditions))
      .orderBy(desc(pnodeStats.recordedAt))
      .limit(limit);

    if (format === 'csv') {
      const csv = toCSV(data as unknown as Record<string, unknown>[]);
      return reply
        .header('Content-Type', 'text/csv')
        .header('Content-Disposition', `attachment; filename="pnode_${id}_stats.csv"`)
        .send(csv);
    }

    return reply.send({
      pnodeId: id,
      exportedAt: new Date().toISOString(),
      count: data.length,
      data,
    });
  });

  // GET /api/export/pnodes/:id/credits - Export credits history for a pNode
  app.get('/pnodes/:id/credits', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const { format, from, to, limit } = exportQuerySchema.parse(request.query);

    const conditions = [eq(creditsHistory.pnodeId, id)];
    if (from) {
      conditions.push(gte(creditsHistory.recordedAt, new Date(from)));
    }
    if (to) {
      conditions.push(lte(creditsHistory.recordedAt, new Date(to)));
    }

    const data = await db
      .select({
        recordedAt: creditsHistory.recordedAt,
        credits: creditsHistory.credits,
        previousCredits: creditsHistory.previousCredits,
        creditsChange: creditsHistory.creditsChange,
        rank: creditsHistory.rank,
      })
      .from(creditsHistory)
      .where(and(...conditions))
      .orderBy(desc(creditsHistory.recordedAt))
      .limit(limit);

    if (format === 'csv') {
      const csv = toCSV(data as unknown as Record<string, unknown>[]);
      return reply
        .header('Content-Type', 'text/csv')
        .header('Content-Disposition', `attachment; filename="pnode_${id}_credits.csv"`)
        .send(csv);
    }

    return reply.send({
      pnodeId: id,
      exportedAt: new Date().toISOString(),
      count: data.length,
      data,
    });
  });

  // GET /api/export/network-summary - Export network summary
  app.get('/network-summary', async (request, reply) => {
    const { format } = exportQuerySchema.parse(request.query);

    // Get network stats
    const statsResult = await db.execute(sql`
      SELECT
        COUNT(*) as total_pnodes,
        COUNT(*) FILTER (WHERE status = 'online') as online_pnodes,
        COUNT(*) FILTER (WHERE status = 'offline') as offline_pnodes,
        COALESCE(SUM(credits), 0) as total_credits,
        COALESCE(AVG(credits) FILTER (WHERE credits > 0), 0) as avg_credits,
        COALESCE(AVG(uptime_percentage) FILTER (WHERE uptime_percentage IS NOT NULL), 0) as avg_uptime,
        COUNT(DISTINCT version) as unique_versions
      FROM pnodes
    `);

    const statsRow = statsResult[0];
    if (!statsRow) {
      throw new Error('Failed to fetch network summary stats');
    }
    const stats = statsRow as Record<string, unknown>;

    const summary = {
      exportedAt: new Date().toISOString(),
      network: {
        totalPNodes: stats.total_pnodes,
        onlinePNodes: stats.online_pnodes,
        offlinePNodes: stats.offline_pnodes,
        totalCredits: stats.total_credits,
        averageCredits: stats.avg_credits,
        averageUptime: stats.avg_uptime,
        uniqueVersions: stats.unique_versions,
      },
    };

    if (format === 'csv') {
      const flatData = [{
        exportedAt: summary.exportedAt,
        ...summary.network,
      }];
      const csv = toCSV(flatData as Record<string, unknown>[]);
      return reply
        .header('Content-Type', 'text/csv')
        .header('Content-Disposition', `attachment; filename="network_summary_${new Date().toISOString().split('T')[0]}.csv"`)
        .send(csv);
    }

    return reply.send(summary);
  });
};

