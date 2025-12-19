import { FastifyPluginAsync } from 'fastify';
import { WebSocket } from 'ws';
import { alertService } from '../services/alert.service.js';

// Store all connected clients
const clients = new Set<WebSocket>();

// Message types for type safety
export interface WSMessage {
  type: string;
  data?: unknown;
}

export interface WSClientMessage {
  type: 'subscribe' | 'unsubscribe' | 'ping';
  channel?: string;
}

/**
 * Broadcast a message to all connected clients
 */
export function broadcastToAll(message: WSMessage) {
  const payload = JSON.stringify(message);

  for (const client of clients) {
    if (client.readyState === WebSocket.OPEN) {
      try {
        client.send(payload);
      } catch (err) {
        console.error('[WebSocket] Broadcast error:', err);
      }
    }
  }
}

/**
 * Send a message to a specific client
 */
export function sendToClient(client: WebSocket, message: WSMessage) {
  if (client.readyState === WebSocket.OPEN) {
    try {
      client.send(JSON.stringify(message));
    } catch (err) {
      console.error('[WebSocket] Send error:', err);
    }
  }
}

/**
 * WebSocket handler plugin
 */
export const websocketHandler: FastifyPluginAsync = async (app) => {
  // Main WebSocket endpoint
  app.get('/ws', { websocket: true }, (socket, _request) => {
    console.log('[WebSocket] Client connected');
    clients.add(socket);

    // Send welcome message
    sendToClient(socket, {
      type: 'connected',
      data: {
        message: 'Connected to Xandeum pNode Analytics',
        timestamp: new Date().toISOString(),
        clientCount: clients.size,
      },
    });

    // Broadcast client count update
    broadcastToAll({
      type: 'client_count',
      data: { count: clients.size },
    });

    // Handle incoming messages
    // eslint-disable-next-line no-undef
    socket.on('message', (data: Buffer | ArrayBuffer | Buffer[]) => {
      try {
        const message = JSON.parse(data.toString()) as WSClientMessage;
        handleClientMessage(socket, message);
      } catch (err) {
        console.error('[WebSocket] Invalid message:', err);
        sendToClient(socket, {
          type: 'error',
          data: { message: 'Invalid message format' },
        });
      }
    });

    // Handle client disconnect
    socket.on('close', () => {
      console.log('[WebSocket] Client disconnected');
      clients.delete(socket);

      // Broadcast updated client count
      broadcastToAll({
        type: 'client_count',
        data: { count: clients.size },
      });
    });

    // Handle errors
    socket.on('error', (err: Error) => {
      console.error('[WebSocket] Socket error:', err);
      clients.delete(socket);
    });
  });

  // Subscribe to alert notifications and forward to WebSocket clients
  alertService.subscribe((notification) => {
    broadcastToAll({
      type: 'alert_triggered',
      data: {
        alertId: notification.alertId,
        pnodeId: notification.pnodeId,
        pnodePubkey: notification.pnode.pubkey,
        message: notification.message,
        currentValue: notification.currentValue,
        triggeredAt: notification.triggeredAt,
      },
    });
  });
};

/**
 * Handle messages from clients
 */
function handleClientMessage(client: WebSocket, message: WSClientMessage) {
  switch (message.type) {
    case 'ping':
      sendToClient(client, {
        type: 'pong',
        data: { timestamp: new Date().toISOString() },
      });
      break;

    case 'subscribe':
      // Future: implement channel subscriptions for specific pNodes
      sendToClient(client, {
        type: 'subscribed',
        data: { channel: message.channel ?? 'all' },
      });
      break;

    case 'unsubscribe':
      sendToClient(client, {
        type: 'unsubscribed',
        data: { channel: message.channel ?? 'all' },
      });
      break;

    default:
      sendToClient(client, {
        type: 'error',
        data: { message: `Unknown message type: ${message.type}` },
      });
  }
}

/**
 * Get count of connected clients
 */
export function getClientCount(): number {
  return clients.size;
}

/**
 * Close all client connections (for graceful shutdown)
 */
export function closeAllConnections() {
  for (const client of clients) {
    try {
      client.close(1001, 'Server shutting down');
    } catch {
      // Ignore errors during shutdown
    }
  }
  clients.clear();
}

