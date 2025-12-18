import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { alertService } from '../services/alert.service.js';

// Request schemas
const createAlertSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  metricType: z.enum(['cpu_usage', 'memory_usage', 'disk_usage', 'peers_count', 'status']),
  condition: z.enum(['gt', 'lt', 'eq', 'neq']),
  threshold: z.number().optional(),
  thresholdText: z.string().optional(),
  pnodeId: z.string().uuid().optional(),
}).refine(
  (data) => {
    // Require threshold for numeric metrics, thresholdText for status
    if (data.metricType === 'status') {
      return !!data.thresholdText;
    }
    return data.threshold !== undefined;
  },
  { message: 'threshold is required for numeric metrics, thresholdText for status' }
);

const updateAlertSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  metricType: z.enum(['cpu_usage', 'memory_usage', 'disk_usage', 'peers_count', 'status']).optional(),
  condition: z.enum(['gt', 'lt', 'eq', 'neq']).optional(),
  threshold: z.number().optional(),
  thresholdText: z.string().optional(),
  pnodeId: z.string().uuid().optional(),
  isActive: z.boolean().optional(),
});

const idParamSchema = z.object({
  id: z.string().uuid(),
});

const listQuerySchema = z.object({
  activeOnly: z.coerce.boolean().default(false),
});

const notificationsQuerySchema = z.object({
  alertId: z.string().uuid().optional(),
  unreadOnly: z.coerce.boolean().default(false),
  limit: z.coerce.number().min(1).max(100).default(50),
});

const markReadSchema = z.object({
  notificationIds: z.array(z.string().uuid()),
});

export const alertsRoutes: FastifyPluginAsync = async (app) => {
  // GET /api/alerts - List all alerts
  app.get('/', async (request, reply) => {
    const { activeOnly } = listQuerySchema.parse(request.query);
    const alerts = await alertService.getAlerts(activeOnly);
    return reply.send({
      alerts,
      count: alerts.length,
    });
  });

  // POST /api/alerts - Create a new alert
  app.post('/', async (request, reply) => {
    const data = createAlertSchema.parse(request.body);
    const alert = await alertService.createAlert(data);
    return reply.status(201).send(alert);
  });

  // GET /api/alerts/notifications - Get alert notifications
  app.get('/notifications', async (request, reply) => {
    const query = notificationsQuerySchema.parse(request.query);
    const notifications = await alertService.getNotifications(query);
    const unreadCount = await alertService.getUnreadCount();

    return reply.send({
      notifications,
      count: notifications.length,
      unreadCount,
    });
  });

  // POST /api/alerts/notifications/read - Mark notifications as read
  app.post('/notifications/read', async (request, reply) => {
    const { notificationIds } = markReadSchema.parse(request.body);
    await alertService.markAsRead(notificationIds);
    return reply.send({ message: 'Notifications marked as read', count: notificationIds.length });
  });

  // POST /api/alerts/check - Manually trigger alert check
  app.post('/check', async (_request, reply) => {
    const results = await alertService.checkAlerts();
    const triggered = results.filter((r) => r.triggered);

    return reply.send({
      message: 'Alert check completed',
      totalChecked: results.length,
      triggeredCount: triggered.length,
      triggered,
    });
  });

  // GET /api/alerts/:id - Get alert details
  app.get('/:id', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const alert = await alertService.getAlertById(id);

    if (!alert) {
      return reply.status(404).send({ error: 'Alert not found' });
    }

    return reply.send(alert);
  });

  // PATCH /api/alerts/:id - Update an alert
  app.patch('/:id', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const data = updateAlertSchema.parse(request.body);

    const alert = await alertService.updateAlert(id, data);

    if (!alert) {
      return reply.status(404).send({ error: 'Alert not found' });
    }

    return reply.send(alert);
  });

  // DELETE /api/alerts/:id - Delete an alert
  app.delete('/:id', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const deleted = await alertService.deleteAlert(id);

    if (!deleted) {
      return reply.status(404).send({ error: 'Alert not found' });
    }

    return reply.send({ message: 'Alert deleted', id });
  });

  // POST /api/alerts/:id/toggle - Toggle alert active status
  app.post('/:id/toggle', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const existing = await alertService.getAlertById(id);

    if (!existing) {
      return reply.status(404).send({ error: 'Alert not found' });
    }

    const alert = await alertService.updateAlert(id, { isActive: !existing.isActive });

    return reply.send({
      message: `Alert ${alert?.isActive ? 'activated' : 'deactivated'}`,
      alert,
    });
  });
};

