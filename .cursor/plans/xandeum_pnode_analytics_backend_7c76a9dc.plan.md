---
name: Xandeum pNode Analytics Backend
overview: Build a high-performance TypeScript backend using Fastify and PostgreSQL that collects pNode data via pRPC, stores historical metrics, and provides real-time updates with WebSocket support for an advanced analytics dashboard.
todos:
  - id: setup-project
    content: Initialize TypeScript project with Fastify, configure ESLint, add dependencies
    status: completed
  - id: setup-database
    content: Set up PostgreSQL with Drizzle ORM, create schema and migrations
    status: completed
    dependencies:
      - setup-project
  - id: setup-redis
    content: Configure Redis client for caching layer
    status: completed
    dependencies:
      - setup-project
  - id: build-prpc-client
    content: Build typed pRPC JSON-RPC 2.0 client with get_version, get_stats, get_pods
    status: completed
    dependencies:
      - setup-project
  - id: implement-collector
    content: Create scheduled data collection jobs using node-cron
    status: completed
    dependencies:
      - setup-database
      - build-prpc-client
  - id: build-pnode-routes
    content: Implement /api/pnodes REST endpoints with filtering and pagination
    status: completed
    dependencies:
      - setup-database
      - setup-redis
  - id: build-stats-routes
    content: Implement /api/stats endpoints for aggregations and trends
    status: completed
    dependencies:
      - build-pnode-routes
  - id: implement-websocket
    content: Add WebSocket server for real-time pNode status updates
    status: completed
    dependencies:
      - implement-collector
  - id: build-alert-system
    content: Create alert engine with configurable thresholds and notifications
    status: completed
    dependencies:
      - implement-websocket
      - build-stats-routes
  - id: add-documentation
    content: Write comprehensive README and API documentation
    status: completed
    dependencies:
      - build-alert-system
---

# Xandeum pNode Analytics Platform - Backend

## Architecture Overview

```mermaid
flowchart TB
    subgraph external [External]
        pNodes[Xandeum pNodes]
        Frontend[Frontend App]
    end
    
    subgraph backend [Fastify Backend]
        API[REST API Routes]
        WS[WebSocket Server]
        pRPC[pRPC Client]
        Scheduler[Data Collector Jobs]
        AlertEngine[Alert Engine]
    end
    
    subgraph storage [Data Layer]
        PostgreSQL[(PostgreSQL)]
        Redis[(Redis Cache)]
    end
    
    pNodes -->|JSON-RPC 2.0| pRPC
    pRPC --> Scheduler
    Scheduler --> PostgreSQL
    Scheduler --> AlertEngine
    AlertEngine --> WS
    API --> PostgreSQL
    API --> Redis
    Frontend -->|HTTP| API
    Frontend -->|WebSocket| WS
```

## Tech Stack

| Component | Technology |

|-----------|------------|

| Runtime | Node.js 20+ with TypeScript |

| Framework | Fastify 5.x with @fastify/websocket |

| Database | PostgreSQL 16 with Drizzle ORM |

| Cache | Redis (via ioredis) |

| Scheduler | node-cron for periodic data collection |

| Validation | Zod + fastify-type-provider-zod |

## Project Structure

```
backend-typescript/
├── src/
│   ├── index.ts                 # Entry point
│   ├── config/                  # Environment config
│   ├── db/
│   │   ├── schema.ts            # Drizzle schema
│   │   └── migrations/          # DB migrations
│   ├── prpc/
│   │   └── client.ts            # pRPC JSON-RPC client
│   ├── services/
│   │   ├── pnode.service.ts     # pNode business logic
│   │   ├── stats.service.ts     # Statistics aggregation
│   │   └── alert.service.ts     # Alert management
│   ├── routes/
│   │   ├── pnodes.ts            # /api/pnodes endpoints
│   │   ├── stats.ts             # /api/stats endpoints
│   │   └── alerts.ts            # /api/alerts endpoints
│   ├── jobs/
│   │   └── collector.ts         # Scheduled data collection
│   └── websocket/
│       └── handler.ts           # Real-time updates
├── drizzle.config.ts
├── package.json
├── tsconfig.json
└── README.md
```

## Core Components

### 1. pRPC Client

A typed JSON-RPC 2.0 client to interact with Xandeum pNodes:

- `get_version()` - Fetch pNode software version
- `get_stats()` - Fetch system metrics, storage info, network activity
- `get_pods()` - Fetch all known peer pNodes from gossip

### 2. Database Schema (PostgreSQL)

Key tables for storing historical data:

- `pnodes` - pNode identity and metadata
- `pnode_stats` - Time-series stats snapshots
- `pnode_events` - Status changes and events
- `alerts` - User-configured alert rules

### 3. API Endpoints

| Method | Endpoint | Description |

|--------|----------|-------------|

| GET | `/api/pnodes` | List all pNodes with filters |

| GET | `/api/pnodes/:id` | Get pNode details |

| GET | `/api/pnodes/:id/stats` | Get historical stats |

| GET | `/api/stats/network` | Network-wide aggregates |

| GET | `/api/stats/trends` | Historical trends |

| POST | `/api/alerts` | Create alert rule |

| GET | `/api/alerts` | List active alerts |

### 4. Real-Time Features

- WebSocket endpoint for live pNode status updates
- Push notifications when pNodes go online/offline
- Alert triggers when thresholds are exceeded

### 5. Data Collection Jobs

Scheduled tasks running via node-cron:

- Every 30s: Poll active pNodes for latest stats
- Every 5m: Discover new pNodes via `get_pods()`
- Daily: Aggregate historical data, cleanup old records

## Implementation Steps

The todos below outline the implementation order: