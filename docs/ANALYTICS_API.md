# Analytics API Documentation

Base URL: `https://your-api-domain.com`

## Overview

The Analytics API provides comprehensive endpoints for visualizing pNode network data, including:
- Time-series charts (uptime, storage, performance)
- Geographic distribution of nodes
- Health scoring and distribution
- Anomaly detection
- Connection health monitoring

---

## Endpoints

### 1. Uptime Chart Data

```
GET /api/analytics/chart/uptime
```

Returns time-series uptime data for chart visualization.

**Query Parameters:**
| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `period` | string | `7d` | Time period: `1h`, `24h`, `7d`, `30d` |
| `interval` | string | `1h` | Data point interval: `15m`, `1h`, `1d` |

**Response:**
```json
{
  "period": "7d",
  "interval": "1h",
  "dataPoints": [
    {
      "timestamp": "2024-01-15T00:00:00.000Z",
      "avg_uptime_hours": 23.5,
      "node_count": 150
    }
  ]
}
```

---

### 2. Storage Chart Data

```
GET /api/analytics/chart/storage
```

Returns storage usage trends over time.

**Query Parameters:**
| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `period` | string | `30d` | Time period |
| `interval` | string | `1d` | Data point interval |

**Response:**
```json
{
  "period": "30d",
  "interval": "1d",
  "dataPoints": [
    {
      "timestamp": "2024-01-15T00:00:00.000Z",
      "total_storage_tb": 125.5,
      "used_storage_tb": 89.2,
      "avg_usage_percent": 71.1
    }
  ]
}
```

---

### 3. Performance Chart Data

```
GET /api/analytics/chart/performance
```

Returns CPU, memory, and disk usage metrics over time.

**Query Parameters:**
| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `period` | string | `24h` | Time period |
| `interval` | string | `15m` | Data point interval |

**Response:**
```json
{
  "period": "24h",
  "interval": "15m",
  "dataPoints": [
    {
      "timestamp": "2024-01-15T12:00:00.000Z",
      "avg_cpu": 45.2,
      "avg_memory": 62.8,
      "avg_disk": 71.5,
      "node_count": 148
    }
  ]
}
```

---

### 4. Geographic Distribution

```
GET /api/analytics/geographic
```

Returns pNode locations for world map visualization.

**Response:**
```json
{
  "distribution": [
    {
      "country": "Germany",
      "countryCode": "DE",
      "count": 45,
      "percentage": 30.0
    },
    {
      "country": "United States",
      "countryCode": "US",
      "count": 38,
      "percentage": 25.3
    }
  ],
  "nodes": [
    {
      "id": "uuid-here",
      "ipAddress": "173.212.207.32",
      "country": "Germany",
      "city": "Nuremberg",
      "latitude": 49.4539,
      "longitude": 11.0775,
      "status": "online"
    }
  ],
  "totalNodes": 150,
  "countriesCount": 25
}
```

---

### 5. Health Score Distribution

```
GET /api/analytics/health-distribution
```

Returns health score distribution across the network.

**Response:**
```json
{
  "gradeA": 45,
  "gradeB": 52,
  "gradeC": 30,
  "gradeD": 15,
  "gradeF": 8,
  "avgScore": 78,
  "ranges": [
    { "range": "90-100", "count": 45 },
    { "range": "80-89", "count": 52 },
    { "range": "70-79", "count": 30 },
    { "range": "60-69", "count": 15 },
    { "range": "50-59", "count": 5 },
    { "range": "40-49", "count": 2 },
    { "range": "0-39", "count": 1 }
  ]
}
```

**Health Score Breakdown:**
- **Grade A (90-100):** Excellent - highly reliable node
- **Grade B (80-89):** Good - reliable with minor issues
- **Grade C (70-79):** Average - acceptable performance
- **Grade D (60-69):** Below average - frequent issues
- **Grade F (0-59):** Poor - unreliable node

---

### 6. Anomalies

```
GET /api/analytics/anomalies
```

Returns detected network anomalies.

**Query Parameters:**
| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `limit` | number | `50` | Max anomalies to return |
| `active_only` | boolean | `false` | Only return active (unresolved) anomalies |

**Response:**
```json
{
  "anomalies": [
    {
      "id": "anomaly_1705312800_abc123",
      "type": "mass_offline",
      "severity": "high",
      "affectedNodes": ["uuid1", "uuid2"],
      "affectedCount": 15,
      "description": "15 nodes (10.0%) went offline in the last 5 minutes",
      "metadata": {
        "offlinePercent": 10.0,
        "windowMs": 300000
      },
      "detectedAt": "2024-01-15T12:00:00.000Z",
      "resolvedAt": null,
      "isActive": true
    }
  ],
  "stats": {
    "total": 5,
    "active": 2,
    "byType": {
      "mass_offline": 2,
      "performance_degradation": 1,
      "storage_anomaly": 1,
      "version_rollback": 1
    },
    "bySeverity": {
      "low": 1,
      "medium": 2,
      "high": 1,
      "critical": 1
    }
  }
}
```

**Anomaly Types:**
| Type | Description |
|------|-------------|
| `mass_offline` | >10% of nodes went offline within 5 minutes |
| `performance_degradation` | Network response times 2x above average |
| `storage_anomaly` | Unusual storage changes (>20%) |
| `version_rollback` | Nodes reverted to older versions |

**Severity Levels:**
- `low` - Minor issue, no immediate action needed
- `medium` - Notable issue, monitor closely
- `high` - Significant issue, investigation recommended
- `critical` - Severe issue, immediate action required

---

### 7. Resolve Anomaly

```
POST /api/analytics/anomalies/:id/resolve
```

Marks an anomaly as resolved.

**Response:**
```json
{
  "success": true,
  "id": "anomaly_1705312800_abc123"
}
```

---

### 8. Connection Health

```
GET /api/analytics/connection-health
```

Returns circuit breaker and connection pool status.

**Response:**
```json
{
  "pool": {
    "totalHosts": 8,
    "healthyHosts": 6,
    "unhealthyHosts": 2,
    "openCircuits": 2,
    "halfOpenCircuits": 0,
    "closedCircuits": 6,
    "avgSuccessRate": 85.5,
    "avgResponseTimeMs": 245
  },
  "circuitBreakers": {
    "total": 8,
    "healthy": 6,
    "unhealthy": 2,
    "open": 2,
    "halfOpen": 0,
    "closed": 6
  },
  "hosts": [
    {
      "host": "173.212.207.32",
      "port": 6000,
      "state": "closed",
      "consecutiveFailures": 0,
      "consecutiveSuccesses": 10,
      "lastSuccess": "2024-01-15T12:00:00.000Z",
      "lastFailure": null,
      "lastError": null,
      "totalRequests": 100,
      "successfulRequests": 98,
      "avgResponseTimeMs": 180,
      "isHealthy": true
    }
  ]
}
```

**Circuit States:**
- `closed` - Normal operation, requests allowed
- `open` - Circuit tripped, requests blocked (node marked unhealthy)
- `half-open` - Testing if node recovered, limited requests

---

### 9. Reset Connection Health

```
POST /api/analytics/connection-health/reset
```

Resets circuit breakers (useful for manual recovery).

**Request Body:**
```json
{
  "host": "173.212.207.32",  // Optional: specific host
  "port": 6000               // Optional: specific port
}
```

If no body provided, resets ALL circuit breakers.

**Response:**
```json
{
  "success": true,
  "message": "Reset circuit for 173.212.207.32:6000"
}
```

---

### 10. Network Overview

```
GET /api/analytics/network-overview
```

Returns comprehensive network summary for dashboard.

**Response:**
```json
{
  "nodes": {
    "online": 142,
    "offline": 8,
    "unknown": 0,
    "total": 150
  },
  "storage": {
    "totalGB": 125500,
    "usedGB": 89200,
    "usagePercent": 71
  },
  "health": {
    "avgScore": 78,
    "avgUptime": 99.2
  },
  "topCountries": [
    { "country": "Germany", "count": 45 },
    { "country": "United States", "count": 38 },
    { "country": "Finland", "count": 22 }
  ],
  "recentAnomalies": [
    {
      "id": "anomaly_123",
      "type": "mass_offline",
      "severity": "medium",
      "description": "5 nodes went offline",
      "detectedAt": "2024-01-15T12:00:00.000Z",
      "isActive": true
    }
  ],
  "connectionHealth": {
    "pool": {
      "totalHosts": 8,
      "healthyHosts": 6,
      "avgSuccessRate": 85.5
    },
    "circuits": {
      "open": 2,
      "halfOpen": 0,
      "closed": 6
    }
  },
  "lastUpdated": "2024-01-15T12:05:00.000Z"
}
```

---

## TypeScript Types

```typescript
// Period options for charts
type ChartPeriod = '1h' | '24h' | '7d' | '30d';
type ChartInterval = '15m' | '1h' | '1d';

// Health grades
type HealthGrade = 'A' | 'B' | 'C' | 'D' | 'F';

// Anomaly types
type AnomalyType = 
  | 'mass_offline'
  | 'performance_degradation'
  | 'storage_anomaly'
  | 'version_rollback';

// Anomaly severity
type AnomalySeverity = 'low' | 'medium' | 'high' | 'critical';

// Circuit breaker state
type CircuitState = 'closed' | 'open' | 'half-open';

// Geographic node for map
interface GeoNode {
  id: string;
  ipAddress: string | null;
  country: string | null;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  status: 'online' | 'offline' | 'unknown';
}

// Anomaly object
interface Anomaly {
  id: string;
  type: AnomalyType;
  severity: AnomalySeverity;
  affectedNodes: string[];
  affectedCount: number;
  description: string;
  metadata: Record<string, unknown>;
  detectedAt: string;
  resolvedAt: string | null;
  isActive: boolean;
}

// Network overview response
interface NetworkOverview {
  nodes: {
    online: number;
    offline: number;
    unknown: number;
    total: number;
  };
  storage: {
    totalGB: number;
    usedGB: number;
    usagePercent: number;
  };
  health: {
    avgScore: number;
    avgUptime: number;
  };
  topCountries: Array<{ country: string; count: number }>;
  recentAnomalies: Anomaly[];
  connectionHealth: {
    pool: PoolStats;
    circuits: CircuitStats;
  };
  lastUpdated: string;
}
```

---

## WebSocket Events

The backend also broadcasts real-time events via WebSocket at `/ws`:

| Event | Description | Payload |
|-------|-------------|---------|
| `stats_updated` | Stats poll completed | `{ successCount, failCount, skippedCount, timestamp }` |
| `health_scores_updated` | Health scores recalculated | `{ updated, timestamp }` |
| `anomaly_detected` | New anomaly detected | `{ id, type, severity, description, affectedCount, detectedAt }` |
| `nodes_discovered` | New nodes found | `{ newCount, updatedCount, timestamp }` |

---

## Rate Limiting

All endpoints are rate limited to **100 requests per minute** per IP address.

Response when rate limited:
```json
{
  "statusCode": 429,
  "error": "Too Many Requests",
  "message": "Rate limit exceeded. Try again in 30 seconds.",
  "retryAfter": 30
}
```

---

## Caching

Most analytics endpoints are cached for performance:
- Chart data: 5 minutes
- Geographic data: 30 minutes
- Health distribution: 5 minutes
- Network overview: 5 minutes

Cached responses include fresh data after cache expiry.
