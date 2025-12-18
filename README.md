# Xandeum pNode Analytics Platform - Backend

A high-performance TypeScript backend for monitoring and analyzing Xandeum pNodes. Built with Fastify, PostgreSQL, Redis, and WebSocket support for real-time updates.

## Features

- **pNode Discovery**: Automatically discovers pNodes from the Xandeum gossip network
- **Pod Credits Integration**: Fetches and tracks credits from `podcredits.xandeum.network`
- **Credits Leaderboard**: Rank pNodes by credits with historical tracking
- **Uptime Tracking**: Calculates and stores uptime percentage for each pNode
- **Real-time Monitoring**: WebSocket-based live updates for pNode status changes
- **Historical Data**: Stores and queries time-series metrics for trend analysis
- **Alert System**: Configurable alerts with threshold-based notifications
- **Data Export**: CSV and JSON export endpoints for analytics data
- **Rate Limiting**: Built-in API rate limiting for production use
- **RESTful API**: Comprehensive API for frontend integration
- **Caching Layer**: Redis-backed caching for optimal performance

## Tech Stack

| Component | Technology |
|-----------|------------|
| Runtime | Node.js 20+ |
| Language | TypeScript 5.x |
| Framework | Fastify 5.x |
| Database | PostgreSQL 16 + Drizzle ORM |
| Cache | Redis (ioredis) |
| Scheduler | node-cron |
| Validation | Zod |
| WebSocket | @fastify/websocket |

## Prerequisites

- Node.js 20 or higher
- PostgreSQL 16+
- Redis 7+
- pnpm, npm, or yarn

## Installation

1. **Clone and install dependencies**:

```bash
cd backend-typescript
npm install
```

2. **Configure environment variables**:

Create a `.env` file in the project root:

```env
# Server Configuration
PORT=3000
HOST=0.0.0.0
NODE_ENV=development

# PostgreSQL Database
DATABASE_URL=postgresql://postgres:password@localhost:5432/xandeum_analytics

# Redis Cache
REDIS_URL=redis://localhost:6379

# Xandeum pRPC Configuration
PRPC_ENDPOINT=https://prpc.xandeum.com

# Pod Credits API
POD_CREDITS_ENDPOINT=https://podcredits.xandeum.network/api/pods-credits

# Data Collection Intervals (in seconds)
STATS_POLL_INTERVAL=30
DISCOVERY_INTERVAL=300
CLEANUP_HOUR=3

# Alert Configuration
ALERT_CHECK_INTERVAL=60
```

3. **Create the database**:

```bash
createdb xandeum_analytics
```

4. **Run database migrations**:

```bash
npm run db:push
```

## Running the Application

### Development Mode

```bash
npm run dev
```

### Production Mode

```bash
npm run build
npm start
```

## API Reference

### Health Check

```http
GET /health
```

Returns server health status including database and Redis connection state.

---

### pNodes

#### List pNodes

```http
GET /api/pnodes?status=online&search=abc&limit=50&offset=0
```

Query Parameters:
- `status` (optional): Filter by status (`online`, `offline`, `unknown`)
- `search` (optional): Search by pubkey or IP address
- `version` (optional): Filter by software version
- `limit` (default: 50, max: 100): Number of results
- `offset` (default: 0): Pagination offset

#### Get pNode Details

```http
GET /api/pnodes/:id
```

#### Get pNode Stats History

```http
GET /api/pnodes/:id/stats?from=2024-01-01T00:00:00Z&to=2024-01-02T00:00:00Z&limit=100
```

#### Get pNode Events

```http
GET /api/pnodes/:id/events?limit=50
```

#### Trigger Discovery

```http
POST /api/pnodes/discover
```

#### Poll Specific pNode

```http
POST /api/pnodes/:id/poll
```

---

### Statistics

#### Network Overview

```http
GET /api/stats/network
```

Returns aggregate statistics:
- Total pNode count
- Online/offline/unknown counts
- Storage utilization
- Average CPU/memory usage
- Total files count

#### Historical Trends

```http
GET /api/stats/trends?period=24h
```

Periods: `24h`, `7d`, `30d`

#### Recent Events

```http
GET /api/stats/events?limit=50
```

#### Version Distribution

```http
GET /api/stats/versions
```

#### Top pNodes

```http
GET /api/stats/top?metric=storage&limit=10
```

Metrics: `storage`, `uptime`, `peers`, `requests`

---

### Alerts

#### List Alerts

```http
GET /api/alerts?activeOnly=true
```

#### Create Alert

```http
POST /api/alerts
Content-Type: application/json

{
  "name": "High CPU Usage",
  "description": "Alert when CPU exceeds 80%",
  "metricType": "cpu_usage",
  "condition": "gt",
  "threshold": 80,
  "pnodeId": null
}
```

Metric Types: `cpu_usage`, `memory_usage`, `disk_usage`, `peers_count`, `status`
Conditions: `gt` (greater than), `lt` (less than), `eq` (equals), `neq` (not equals)

#### Get Alert Details

```http
GET /api/alerts/:id
```

#### Update Alert

```http
PATCH /api/alerts/:id
Content-Type: application/json

{
  "isActive": false
}
```

#### Delete Alert

```http
DELETE /api/alerts/:id
```

#### Get Notifications

```http
GET /api/alerts/notifications?unreadOnly=true&limit=50
```

#### Mark Notifications Read

```http
POST /api/alerts/notifications/read
Content-Type: application/json

{
  "notificationIds": ["uuid1", "uuid2"]
}
```

---

### Leaderboard (Credits)

#### Get Credits Leaderboard

```http
GET /api/leaderboard?limit=50&offset=0
```

Returns pNodes ranked by credits with pagination.

#### Get Credits Statistics

```http
GET /api/leaderboard/stats
```

Returns network-wide credits statistics (total, average, median).

#### Get Top Movers

```http
GET /api/leaderboard/movers?limit=10
```

Returns top gainers and losers based on recent credit changes.

#### Get Credits History for pNode

```http
GET /api/leaderboard/:id/history?from=2024-01-01T00:00:00Z&limit=100
```

#### Get Uptime Leaderboard

```http
GET /api/leaderboard/uptime?limit=50
```

Returns pNodes ranked by uptime percentage.

#### Sync Credits Manually

```http
POST /api/leaderboard/sync
```

Triggers manual sync from `podcredits.xandeum.network`.

---

### Export

#### Export All pNodes

```http
GET /api/export/pnodes?format=csv&limit=1000
```

Formats: `json`, `csv`

#### Export Leaderboard

```http
GET /api/export/leaderboard?format=csv
```

#### Export pNode Stats

```http
GET /api/export/pnodes/:id/stats?format=csv&from=2024-01-01T00:00:00Z
```

#### Export pNode Credits History

```http
GET /api/export/pnodes/:id/credits?format=csv
```

#### Export Network Summary

```http
GET /api/export/network-summary?format=json
```

---

## WebSocket API

Connect to the WebSocket endpoint for real-time updates:

```javascript
const ws = new WebSocket('ws://localhost:3000/ws');

ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  console.log(message.type, message.data);
};

// Send ping
ws.send(JSON.stringify({ type: 'ping' }));
```

### Message Types (Server → Client)

| Type | Description |
|------|-------------|
| `connected` | Initial connection confirmation |
| `client_count` | Updated count of connected clients |
| `stats_updated` | New stats collected from pNodes |
| `nodes_discovered` | New pNodes discovered via gossip |
| `alert_triggered` | An alert condition was met |
| `pong` | Response to ping |

### Message Types (Client → Server)

| Type | Description |
|------|-------------|
| `ping` | Keep-alive ping |
| `subscribe` | Subscribe to a channel |
| `unsubscribe` | Unsubscribe from a channel |

---

## Database Schema

### Tables

- **pnodes**: pNode identity and metadata
- **pnode_stats**: Time-series stats snapshots
- **pnode_events**: Status changes and events
- **alerts**: User-configured alert rules
- **alert_notifications**: Triggered alert instances

### Migrations

Generate migrations after schema changes:

```bash
npm run db:generate
```

Apply migrations:

```bash
npm run db:migrate
```

Open Drizzle Studio for database inspection:

```bash
npm run db:studio
```

---

## Project Structure

```
src/
├── index.ts              # Application entry point
├── config/
│   └── index.ts          # Environment configuration
├── db/
│   ├── index.ts          # Database connection
│   ├── schema.ts         # Drizzle schema definitions
│   └── migrations/       # Database migrations
├── cache/
│   └── redis.ts          # Redis client and helpers
├── prpc/
│   └── client.ts         # Xandeum pRPC JSON-RPC client
├── services/
│   ├── pnode.service.ts  # pNode business logic
│   ├── stats.service.ts  # Statistics aggregation
│   └── alert.service.ts  # Alert management
├── routes/
│   ├── pnodes.ts         # /api/pnodes endpoints
│   ├── stats.ts          # /api/stats endpoints
│   └── alerts.ts         # /api/alerts endpoints
├── jobs/
│   └── collector.ts      # Scheduled data collection
└── websocket/
    └── handler.ts        # WebSocket handler
```

---

## Scheduled Jobs

| Job | Interval | Description |
|-----|----------|-------------|
| Stats Poll | 30s | Collects metrics from online pNodes |
| Discovery | 5m | Discovers new pNodes from gossip |
| Alert Check | 1m | Evaluates active alert rules |
| Cleanup | Daily 3AM | Removes old stats and events |

---

## Development

### Linting

```bash
npm run lint
npm run lint:fix
```

### Type Checking

```bash
npx tsc --noEmit
```

---

## Environment Variables Reference

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | 3000 | Server port |
| `HOST` | 0.0.0.0 | Server host |
| `NODE_ENV` | development | Environment mode |
| `DATABASE_URL` | - | PostgreSQL connection string |
| `REDIS_URL` | redis://localhost:6379 | Redis connection string |
| `PRPC_ENDPOINT` | https://xandeum.network/prpc | Xandeum pRPC endpoint |
| `STATS_POLL_INTERVAL` | 30 | Stats collection interval (seconds) |
| `DISCOVERY_INTERVAL` | 300 | Node discovery interval (seconds) |
| `CLEANUP_HOUR` | 3 | Hour for daily cleanup (0-23) |
| `ALERT_CHECK_INTERVAL` | 60 | Alert check interval (seconds) |

---

## License

MIT

---

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run linting and tests
5. Submit a pull request

---

## Support

For questions or issues, please open a GitHub issue or contact the Xandeum Labs team.

