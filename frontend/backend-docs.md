# Xandeum pNode Analytics API Documentation

Complete API documentation for frontend integration with the Xandeum pNode Analytics backend.

## Table of Contents

- [Base Information](#base-information)
- [Authentication](#authentication)
- [Rate Limiting](#rate-limiting)
- [Data Models](#data-models)
- [Endpoints](#endpoints)
  - [Health & Info](#health--info)
  - [pNodes](#pnodes)
  - [Statistics](#statistics)
  - [Alerts](#alerts)
  - [Leaderboard](#leaderboard)
  - [Export](#export)
  - [WebSocket](#websocket)
- [Error Handling](#error-handling)
- [Integration Examples](#integration-examples)

---

## Base Information

**Base URL**: `http://localhost:3000` (development) or your production URL

**API Prefix**: `/api`

**Content-Type**: `application/json`

**API Version**: `1.0.0`

---

## Authentication

Currently, the API does not require authentication. All endpoints are publicly accessible.

---

## Rate Limiting

- **Limit**: 100 requests per minute per IP address
- **Response Headers**:
  - `X-RateLimit-Limit`: Maximum requests allowed
  - `X-RateLimit-Remaining`: Remaining requests in current window
  - `Retry-After`: Seconds to wait before retrying (when rate limited)
- **Rate Limit Exceeded Response**:
  ```json
  {
    "statusCode": 429,
    "error": "Too Many Requests",
    "message": "Rate limit exceeded. Try again in X seconds.",
    "retryAfter": 60
  }
  ```

---

## Data Models

### PNode

```typescript
{
  id: string;                    // UUID
  pubkey: string;                // Public key (unique identifier)
  ipAddress: string | null;      // IP address
  port: number | null;            // Port number
  version: string | null;         // pNode version
  status: "online" | "offline" | "unknown";
  credits: number | null;         // Current credits
  creditsRank: number | null;      // Rank by credits
  creditsUpdatedAt: string | null; // ISO timestamp
  uptimePercentage: number | null; // 0-100
  totalChecks: number | null;     // Total health checks performed
  successfulChecks: number | null; // Successful health checks
  firstSeenAt: string;            // ISO timestamp
  lastSeenAt: string;            // ISO timestamp
  metadata: Record<string, unknown> | null;
  createdAt: string;              // ISO timestamp
  updatedAt: string;             // ISO timestamp
}
```

### PNodeStats

```typescript
{
  id: string;                    // UUID
  pnodeId: string;               // Reference to pNode
  cpuUsage: number | null;       // Percentage (0-100)
  memoryUsage: number | null;    // Percentage (0-100)
  diskUsage: number | null;      // Percentage (0-100)
  totalStorage: number | null;    // GB
  usedStorage: number | null;    // GB
  filesCount: number | null;
  bytesReceived: number | null;
  bytesSent: number | null;
  peersCount: number | null;
  uptimeSeconds: number | null;
  requestsHandled: number | null;
  rawStats: Record<string, unknown> | null;
  recordedAt: string;            // ISO timestamp
}
```

### PNodeEvent

```typescript
{
  id: string;                    // UUID
  pnodeId: string;               // Reference to pNode
  eventType: string;             // "online" | "offline" | "version_change" | "threshold_exceeded" | "discovered"
  previousValue: string | null;
  newValue: string | null;
  description: string | null;
  metadata: Record<string, unknown> | null;
  occurredAt: string;            // ISO timestamp
}
```

### Alert

```typescript
{
  id: string;                    // UUID
  name: string;                  // Alert name
  description: string | null;
  metricType: "cpu_usage" | "memory_usage" | "disk_usage" | "peers_count" | "status";
  condition: "gt" | "lt" | "eq" | "neq";
  threshold: number | null;      // For numeric metrics
  thresholdText: string | null;  // For status comparisons
  pnodeId: string | null;        // null = applies to all pNodes
  isActive: boolean;
  lastTriggeredAt: string | null; // ISO timestamp
  triggerCount: number;
  createdAt: string;             // ISO timestamp
  updatedAt: string;             // ISO timestamp
}
```

### AlertNotification

```typescript
{
  id: string;                    // UUID
  alertId: string;               // Reference to Alert
  pnodeId: string;              // Reference to pNode
  currentValue: string;          // Current metric value that triggered alert
  message: string;               // Alert message
  isRead: boolean;
  triggeredAt: string;           // ISO timestamp
}
```

### CreditsHistory

```typescript
{
  id: string;                    // UUID
  pnodeId: string;               // Reference to pNode
  credits: number;               // Credits at this point
  previousCredits: number | null;
  creditsChange: number | null;   // Change from previous
  rank: number | null;
  recordedAt: string;            // ISO timestamp
}
```

---

## Endpoints

### Health & Info

#### GET `/health`

Health check endpoint (not rate limited).

**Response**:
```json
{
  "status": "ok",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "database": "connected",
  "redis": "connected",
  "version": "1.0.0"
}
```

#### GET `/`

API information endpoint.

**Response**:
```json
{
  "name": "Xandeum pNode Analytics API",
  "version": "1.0.0",
  "description": "Analytics platform for Xandeum pNodes",
  "endpoints": {
    "pnodes": "/api/pnodes",
    "stats": "/api/stats",
    "alerts": "/api/alerts",
    "leaderboard": "/api/leaderboard",
    "export": "/api/export",
    "websocket": "/ws",
    "health": "/health"
  }
}
```

---

### pNodes

#### GET `/api/pnodes`

List all pNodes with filtering and pagination.

**Query Parameters**:
- `status` (optional): Filter by status (`online`, `offline`, `unknown`)
- `search` (optional): Search by pubkey or IP address
- `version` (optional): Filter by version
- `limit` (optional): Number of results (1-100, default: 50)
- `offset` (optional): Pagination offset (default: 0)

**Response**:
```json
{
  "data": [/* PNode[] */],
  "total": 100,
  "limit": 50,
  "offset": 0,
  "hasMore": true
}
```

**Example**:
```bash
GET /api/pnodes?status=online&limit=20&offset=0
```

#### GET `/api/pnodes/versions`

Get list of unique pNode versions.

**Response**:
```json
{
  "versions": ["0.7.0", "0.6.5", "0.7.1"]
}
```

#### GET `/api/pnodes/status-distribution`

Get count of pNodes by status.

**Response**:
```json
{
  "distribution": {
    "online": 50,
    "offline": 10,
    "unknown": 5
  }
}
```

#### GET `/api/pnodes/:id`

Get details for a specific pNode.

**Path Parameters**:
- `id`: pNode UUID

**Response**: `PNode`

**Error**: `404` if pNode not found

#### GET `/api/pnodes/:id/stats`

Get historical stats for a pNode.

**Path Parameters**:
- `id`: pNode UUID

**Query Parameters**:
- `from` (optional): ISO datetime string (start of range)
- `to` (optional): ISO datetime string (end of range)
- `limit` (optional): Number of results (1-500, default: 100)

**Response**:
```json
{
  "pnodeId": "uuid",
  "stats": [/* PNodeStats[] */],
  "count": 100
}
```

**Example**:
```bash
GET /api/pnodes/123e4567-e89b-12d3-a456-426614174000/stats?from=2024-01-01T00:00:00Z&limit=50
```

#### GET `/api/pnodes/:id/events`

Get events for a pNode.

**Path Parameters**:
- `id`: pNode UUID

**Query Parameters**:
- `limit` (optional): Number of results (1-100, default: 50)

**Response**:
```json
{
  "pnodeId": "uuid",
  "events": [/* PNodeEvent[] */],
  "count": 50
}
```

#### POST `/api/pnodes/discover`

Trigger pNode discovery from seed nodes.

**Response**:
```json
{
  "message": "Discovery completed",
  "discovered": 10,
  "updated": 5
}
```

#### POST `/api/pnodes/:id/poll`

Manually poll a specific pNode for latest data.

**Path Parameters**:
- `id`: pNode UUID

**Response**:
```json
{
  "message": "Poll successful",
  "success": true
}
```

---

### Statistics

#### GET `/api/stats/network`

Get current network-wide statistics.

**Response**:
```json
{
  "totalPNodes": 100,
  "onlinePNodes": 80,
  "offlinePNodes": 15,
  "unknownPNodes": 5,
  "totalStorage": 10000.5,      // GB
  "usedStorage": 7500.2,        // GB
  "averageCpuUsage": 45.5,      // Percentage
  "averageMemoryUsage": 60.2,   // Percentage
  "averagePeersCount": 25.3,
  "totalFilesCount": 1500000,
  "lastUpdated": "2024-01-01T00:00:00.000Z"
}
```

#### GET `/api/stats/trends`

Get historical trends for the network.

**Query Parameters**:
- `period` (optional): `24h` | `7d` | `30d` (default: `24h`)

**Response**:
```json
{
  "pnodeCount": [
    { "timestamp": "2024-01-01T00:00:00Z", "value": 100 }
  ],
  "onlineCount": [
    { "timestamp": "2024-01-01T00:00:00Z", "value": 80 }
  ],
  "storageUsage": [
    { "timestamp": "2024-01-01T00:00:00Z", "value": 7500.2 }
  ],
  "avgCpuUsage": [
    { "timestamp": "2024-01-01T00:00:00Z", "value": 45.5 }
  ],
  "avgMemoryUsage": [
    { "timestamp": "2024-01-01T00:00:00Z", "value": 60.2 }
  ],
  "period": "24h"
}
```

#### GET `/api/stats/period`

Get aggregated stats for a custom time range.

**Query Parameters**:
- `from` (required): ISO datetime string
- `to` (required): ISO datetime string

**Response**:
```json
{
  "from": "2024-01-01T00:00:00Z",
  "to": "2024-01-02T00:00:00Z",
  "stats": {
    "avgCpu": 45.5,
    "avgMemory": 60.2,
    "avgDisk": 70.1,
    "maxStorage": 1000.5,
    "avgPeers": 25.3,
    "totalRecords": 10000
  }
}
```

#### GET `/api/stats/events`

Get recent events across all pNodes.

**Query Parameters**:
- `limit` (optional): Number of results (1-100, default: 50)

**Response**:
```json
{
  "events": [
    {
      "event": {/* PNodeEvent */},
      "pnode": {
        "id": "uuid",
        "pubkey": "pubkey",
        "ipAddress": "1.2.3.4"
      }
    }
  ],
  "count": 50
}
```

#### GET `/api/stats/versions`

Get version distribution across the network.

**Response**:
```json
{
  "distribution": [
    { "version": "0.7.0", "count": 50 },
    { "version": "0.6.5", "count": 30 }
  ],
  "total": 80
}
```

#### GET `/api/stats/top`

Get top pNodes by a specific metric.

**Query Parameters**:
- `metric` (optional): `storage` | `uptime` | `peers` | `requests` (default: `storage`)
- `limit` (optional): Number of results (1-50, default: 10)

**Response**:
```json
{
  "metric": "storage",
  "pnodes": [
    {
      "id": "uuid",
      "pubkey": "pubkey",
      "ip_address": "1.2.3.4",
      "version": "0.7.0",
      "status": "online",
      "metric_value": 1000.5
    }
  ],
  "count": 10
}
```

#### GET `/api/stats/summary`

Get a comprehensive summary of network stats, versions, and recent events.

**Response**:
```json
{
  "network": {/* NetworkStats */},
  "versions": [/* VersionDistribution[] */],
  "recentEvents": [
    {
      "type": "online",
      "pnodePubkey": "pubkey",
      "occurredAt": "2024-01-01T00:00:00Z"
    }
  ]
}
```

---

### Alerts

#### GET `/api/alerts`

List all alerts.

**Query Parameters**:
- `activeOnly` (optional): Boolean (default: `false`)

**Response**:
```json
{
  "alerts": [/* Alert[] */],
  "count": 10
}
```

#### POST `/api/alerts`

Create a new alert.

**Request Body**:
```json
{
  "name": "High CPU Usage",
  "description": "Alert when CPU exceeds 80%",
  "metricType": "cpu_usage",
  "condition": "gt",
  "threshold": 80,
  "pnodeId": "uuid" // optional, null = all pNodes
}
```

**Note**: For `status` metric type, use `thresholdText` instead of `threshold`.

**Response**: `Alert` (201 Created)

#### GET `/api/alerts/notifications`

Get alert notifications.

**Query Parameters**:
- `alertId` (optional): Filter by alert UUID
- `unreadOnly` (optional): Boolean (default: `false`)
- `limit` (optional): Number of results (1-100, default: 50)

**Response**:
```json
{
  "notifications": [
    {
      "id": "uuid",
      "alertId": "uuid",
      "pnodeId": "uuid",
      "currentValue": "85.5",
      "message": "cpu_usage is 85.5 (threshold: gt 80)",
      "isRead": false,
      "triggeredAt": "2024-01-01T00:00:00Z",
      "pnode": {
        "pubkey": "pubkey",
        "ipAddress": "1.2.3.4"
      }
    }
  ],
  "count": 10,
  "unreadCount": 5
}
```

#### POST `/api/alerts/notifications/read`

Mark notifications as read.

**Request Body**:
```json
{
  "notificationIds": ["uuid1", "uuid2"]
}
```

**Response**:
```json
{
  "message": "Notifications marked as read",
  "count": 2
}
```

#### POST `/api/alerts/check`

Manually trigger alert check.

**Response**:
```json
{
  "message": "Alert check completed",
  "totalChecked": 10,
  "triggeredCount": 2,
  "triggered": [
    {
      "alertId": "uuid",
      "pnodeId": "uuid",
      "triggered": true,
      "currentValue": "85.5",
      "message": "cpu_usage is 85.5 (threshold: gt 80)"
    }
  ]
}
```

#### GET `/api/alerts/:id`

Get alert details.

**Path Parameters**:
- `id`: Alert UUID

**Response**: `Alert`

**Error**: `404` if alert not found

#### PATCH `/api/alerts/:id`

Update an alert.

**Path Parameters**:
- `id`: Alert UUID

**Request Body** (all fields optional):
```json
{
  "name": "Updated Name",
  "description": "Updated description",
  "metricType": "memory_usage",
  "condition": "lt",
  "threshold": 90,
  "isActive": false
}
```

**Response**: `Alert`

**Error**: `404` if alert not found

#### DELETE `/api/alerts/:id`

Delete an alert.

**Path Parameters**:
- `id`: Alert UUID

**Response**:
```json
{
  "message": "Alert deleted",
  "id": "uuid"
}
```

**Error**: `404` if alert not found

#### POST `/api/alerts/:id/toggle`

Toggle alert active status.

**Path Parameters**:
- `id`: Alert UUID

**Response**:
```json
{
  "message": "Alert activated",
  "alert": {/* Alert */}
}
```

---

### Leaderboard

#### GET `/api/leaderboard`

Get credits leaderboard with pagination.

**Query Parameters**:
- `limit` (optional): Number of results (1-100, default: 50)
- `offset` (optional): Pagination offset (default: 0)

**Response**:
```json
{
  "leaderboard": [
    {
      "id": "uuid",
      "pubkey": "pubkey",
      "credits": 10000,
      "rank": 1,
      "creditsChange": 100,
      "uptimePercentage": 99.5,
      "status": "online",
      "version": "0.7.0"
    }
  ],
  "total": 100,
  "limit": 50,
  "offset": 0,
  "hasMore": true
}
```

#### GET `/api/leaderboard/stats`

Get network credits statistics.

**Response**:
```json
{
  "totalCredits": 1000000,
  "totalPods": 100,
  "averageCredits": 10000,
  "medianCredits": 8500,
  "topPodCredits": 50000,
  "lastUpdated": "2024-01-01T00:00:00.000Z"
}
```

#### GET `/api/leaderboard/movers`

Get top gainers and losers.

**Query Parameters**:
- `limit` (optional): Number of results (1-50, default: 10)

**Response**:
```json
{
  "gainers": [
    {
      "pubkey": "pubkey1",
      "creditsChange": 500,
      "currentCredits": 10500
    }
  ],
  "losers": [
    {
      "pubkey": "pubkey2",
      "creditsChange": -200,
      "currentCredits": 9800
    }
  ]
}
```

#### GET `/api/leaderboard/:id/history`

Get credits history for a pNode.

**Path Parameters**:
- `id`: pNode UUID

**Query Parameters**:
- `from` (optional): ISO datetime string
- `to` (optional): ISO datetime string
- `limit` (optional): Number of results (1-500, default: 100)

**Response**:
```json
{
  "pnodeId": "uuid",
  "pubkey": "pubkey",
  "currentCredits": 10000,
  "currentRank": 1,
  "history": [/* CreditsHistory[] */],
  "count": 100
}
```

#### POST `/api/leaderboard/sync`

Manually trigger credits sync from external API.

**Response**:
```json
{
  "message": "Credits sync completed",
  "updated": 50,
  "new": 5
}
```

#### GET `/api/leaderboard/uptime`

Get pNodes sorted by uptime percentage.

**Query Parameters**:
- `limit` (optional): Number of results (1-100, default: 50)
- `offset` (optional): Pagination offset (default: 0)

**Response**:
```json
{
  "leaderboard": [
    {
      "rank": 1,
      "id": "uuid",
      "pubkey": "pubkey",
      "uptimePercentage": 99.9,
      "totalChecks": 1000,
      "successfulChecks": 999,
      "status": "online",
      "lastSeenAt": "2024-01-01T00:00:00Z"
    }
  ],
  "total": 50
}
```

---

### Export

All export endpoints support `format` query parameter: `json` (default) or `csv`.

#### GET `/api/export/pnodes`

Export all pNodes.

**Query Parameters**:
- `format` (optional): `json` | `csv` (default: `json`)
- `limit` (optional): Number of results (1-10000, default: 1000)

**Response**:
- JSON: `{ "exportedAt": "...", "count": 100, "data": [...] }`
- CSV: File download with headers

#### GET `/api/export/leaderboard`

Export credits leaderboard.

**Query Parameters**:
- `format` (optional): `json` | `csv` (default: `json`)
- `limit` (optional): Number of results (1-10000, default: 1000)

#### GET `/api/export/pnodes/:id/stats`

Export stats for a specific pNode.

**Path Parameters**:
- `id`: pNode UUID

**Query Parameters**:
- `format` (optional): `json` | `csv` (default: `json`)
- `from` (optional): ISO datetime string
- `to` (optional): ISO datetime string
- `limit` (optional): Number of results (1-10000, default: 1000)

#### GET `/api/export/pnodes/:id/credits`

Export credits history for a pNode.

**Path Parameters**:
- `id`: pNode UUID

**Query Parameters**:
- `format` (optional): `json` | `csv` (default: `json`)
- `from` (optional): ISO datetime string
- `to` (optional): ISO datetime string
- `limit` (optional): Number of results (1-10000, default: 1000)

#### GET `/api/export/network-summary`

Export network summary statistics.

**Query Parameters**:
- `format` (optional): `json` | `csv` (default: `json`)

**Response**:
```json
{
  "exportedAt": "2024-01-01T00:00:00Z",
  "network": {
    "totalPNodes": 100,
    "onlinePNodes": 80,
    "offlinePNodes": 15,
    "totalCredits": 1000000,
    "averageCredits": 10000,
    "averageUptime": 95.5,
    "uniqueVersions": 5
  }
}
```

---

### WebSocket

#### WebSocket `/ws`

Real-time updates via WebSocket connection.

**Connection**:
```javascript
const ws = new WebSocket('ws://localhost:3000/ws');
```

**Client Messages** (send JSON):

1. **Ping**:
```json
{ "type": "ping" }
```

2. **Subscribe** (future feature):
```json
{ "type": "subscribe", "channel": "all" }
```

3. **Unsubscribe**:
```json
{ "type": "unsubscribe", "channel": "all" }
```

**Server Messages** (receive JSON):

1. **Connected**:
```json
{
  "type": "connected",
  "data": {
    "message": "Connected to Xandeum pNode Analytics",
    "timestamp": "2024-01-01T00:00:00Z",
    "clientCount": 5
  }
}
```

2. **Client Count Update**:
```json
{
  "type": "client_count",
  "data": { "count": 5 }
}
```

3. **Alert Triggered**:
```json
{
  "type": "alert_triggered",
  "data": {
    "alertId": "uuid",
    "pnodeId": "uuid",
    "pnodePubkey": "pubkey",
    "message": "cpu_usage is 85.5 (threshold: gt 80)",
    "currentValue": "85.5",
    "triggeredAt": "2024-01-01T00:00:00Z"
  }
}
```

4. **Pong** (response to ping):
```json
{
  "type": "pong",
  "data": { "timestamp": "2024-01-01T00:00:00Z" }
}
```

5. **Error**:
```json
{
  "type": "error",
  "data": { "message": "Error description" }
}
```

**Example Usage**:
```javascript
const ws = new WebSocket('ws://localhost:3000/ws');

ws.onopen = () => {
  console.log('Connected to WebSocket');
  // Send ping to test connection
  ws.send(JSON.stringify({ type: 'ping' }));
};

ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  
  switch (message.type) {
    case 'connected':
      console.log('Connection confirmed:', message.data);
      break;
    case 'alert_triggered':
      console.log('Alert triggered:', message.data);
      // Update UI with alert notification
      break;
    case 'pong':
      console.log('Pong received:', message.data);
      break;
    default:
      console.log('Received:', message);
  }
};

ws.onerror = (error) => {
  console.error('WebSocket error:', error);
};

ws.onclose = () => {
  console.log('WebSocket disconnected');
};
```

---

## Error Handling

### Standard Error Response

```json
{
  "error": "Error message",
  "statusCode": 400
}
```

### Common Status Codes

- `200`: Success
- `201`: Created
- `400`: Bad Request (invalid parameters)
- `404`: Not Found
- `429`: Too Many Requests (rate limited)
- `500`: Internal Server Error

### Validation Errors

When using Zod validation (most endpoints), invalid requests return:
```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Validation error details"
}
```

---

## Integration Examples

### JavaScript/TypeScript

#### Fetch API Example

```typescript
const API_BASE = 'http://localhost:3000/api';

// Get all pNodes
async function getPNodes(filters = {}) {
  const params = new URLSearchParams(filters);
  const response = await fetch(`${API_BASE}/pnodes?${params}`);
  return response.json();
}

// Get network stats
async function getNetworkStats() {
  const response = await fetch(`${API_BASE}/stats/network`);
  return response.json();
}

// Create alert
async function createAlert(alertData) {
  const response = await fetch(`${API_BASE}/alerts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(alertData),
  });
  return response.json();
}

// Get pNode stats with time range
async function getPNodeStats(pnodeId, from, to) {
  const params = new URLSearchParams({
    from: from.toISOString(),
    to: to.toISOString(),
  });
  const response = await fetch(`${API_BASE}/pnodes/${pnodeId}/stats?${params}`);
  return response.json();
}
```

#### Axios Example

```typescript
import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:3000/api',
  headers: { 'Content-Type': 'application/json' },
});

// Get leaderboard
const getLeaderboard = async (limit = 50, offset = 0) => {
  const { data } = await api.get('/leaderboard', {
    params: { limit, offset },
  });
  return data;
};

// Update alert
const updateAlert = async (alertId, updates) => {
  const { data } = await api.patch(`/alerts/${alertId}`, updates);
  return data;
};

// Export data as CSV
const exportPNodesCSV = async () => {
  const { data } = await api.get('/export/pnodes', {
    params: { format: 'csv' },
    responseType: 'blob',
  });
  // Create download link
  const url = window.URL.createObjectURL(new Blob([data]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'pnodes.csv');
  document.body.appendChild(link);
  link.click();
};
```

### React Hook Example

```typescript
import { useState, useEffect } from 'react';

function useNetworkStats() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function fetchStats() {
      try {
        setLoading(true);
        const response = await fetch('http://localhost:3000/api/stats/network');
        const data = await response.json();
        setStats(data);
      } catch (err) {
        setError(err);
      } finally {
        setLoading(false);
      }
    }

    fetchStats();
    // Refresh every 30 seconds
    const interval = setInterval(fetchStats, 30000);
    return () => clearInterval(interval);
  }, []);

  return { stats, loading, error };
}
```

### React WebSocket Hook Example

```typescript
import { useEffect, useState, useRef } from 'react';

function useWebSocketAlerts() {
  const [alerts, setAlerts] = useState([]);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const ws = new WebSocket('ws://localhost:3000/ws');
    wsRef.current = ws;

    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.type === 'alert_triggered') {
        setAlerts((prev) => [message.data, ...prev]);
      }
    };

    return () => {
      ws.close();
    };
  }, []);

  return alerts;
}
```

### Python Example

```python
import requests
from datetime import datetime, timedelta

API_BASE = "http://localhost:3000/api"

# Get network stats
def get_network_stats():
    response = requests.get(f"{API_BASE}/stats/network")
    return response.json()

# Get pNodes with filters
def get_pnodes(status=None, limit=50):
    params = {"limit": limit}
    if status:
        params["status"] = status
    response = requests.get(f"{API_BASE}/pnodes", params=params)
    return response.json()

# Create alert
def create_alert(name, metric_type, condition, threshold):
    data = {
        "name": name,
        "metricType": metric_type,
        "condition": condition,
        "threshold": threshold
    }
    response = requests.post(f"{API_BASE}/alerts", json=data)
    return response.json()

# Get trends for last 7 days
def get_weekly_trends():
    response = requests.get(f"{API_BASE}/stats/trends", params={"period": "7d"})
    return response.json()
```

---

## Notes

1. **Timestamps**: All timestamps are in ISO 8601 format (UTC)
2. **Pagination**: Use `limit` and `offset` for paginated endpoints. Check `hasMore` to determine if more data is available.
3. **Caching**: Some endpoints are cached (network stats, trends). Data may be slightly stale but improves performance.
4. **WebSocket Reconnection**: Implement reconnection logic in your WebSocket client for production use.
5. **Error Retry**: Implement exponential backoff for rate limit errors (429).
6. **Data Export**: CSV exports include appropriate headers for file downloads.

---

## Support

For issues or questions, refer to the project repository or contact the development team.
