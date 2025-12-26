# Feature Documentation

## Core Features

### 1. pNode Discovery & Collection

The backend automatically discovers and collects data from Xandeum pNodes using the pRPC protocol.

**How it works:**
1. Connects to seed nodes on port 6000
2. Calls `get-pods-with-stats` RPC method
3. Receives list of all pNodes with their stats
4. Stores/updates in PostgreSQL database
5. Creates snapshot record for historical tracking

**Configuration:**
```env
SEED_NODES=192.190.136.36,45.151.122.71,173.212.207.32
```

**Collection interval:** Every 15 minutes

---

### 2. IP Geolocation

Every pNode's IP address is geolocated to provide geographic insights.

**Data captured:**
- Country code (e.g., "US", "DE")
- Country name
- City
- Region
- Latitude/Longitude
- Country flag emoji

**Implementation:** Uses `geoip-lite` with MaxMind's GeoLite2 database (bundled, no API calls needed)

**Example response:**
```json
{
  "pubkey": "abc123...",
  "address": "173.212.207.32",
  "country": "DE",
  "city": "Nuremberg",
  "region": "Bavaria",
  "country_flag": "🇩🇪"
}
```

---

### 3. Storage Ranking

pNodes are ranked by their storage contribution to the network.

**Ranking metrics:**
- `storage_committed` - Total storage pledged (primary)
- `uptime` - How long the node has been running
- `observation_count` - How many times we've seen the node

**API endpoint:**
```
GET /api/pnodes/ranking?sort=storage_committed&limit=50
```

---

### 4. Network Statistics

Aggregated statistics across all pNodes.

**Metrics provided:**
- Total pNode count
- Public vs private node breakdown
- Total storage committed (formatted)
- Total storage used (formatted)
- Average uptime in days
- Last snapshot timestamp

**API endpoint:**
```
GET /api/stats
```

**Example response:**
```json
{
  "total_pnodes": 250,
  "public_pnodes": 65,
  "private_pnodes": 185,
  "storage": {
    "total_committed": "121060948128722",
    "total_committed_formatted": "110.10 TB",
    "total_used": "5007828584",
    "total_used_formatted": "4.66 GB"
  },
  "average_uptime_seconds": 678783,
  "average_uptime_days": 7.9,
  "last_snapshot": {
    "id": "...",
    "taken_at": "2025-12-26T06:02:10.511Z",
    "source_node": "192.190.136.36",
    "pnodes_observed": 250
  }
}
```

---

### 5. Data Export

Export pNode data in CSV or JSON format for external analysis.

**Formats:**
- CSV - Spreadsheet compatible
- JSON - Full data with nested objects

**Fields exported:**
- pubkey
- address
- version
- storage_committed
- storage_used
- uptime
- is_public
- country
- city
- region
- country_flag

**API endpoints:**
```
GET /api/export/pnodes?format=csv
GET /api/export/pnodes?format=json
```

---

### 6. Health Score (Backend)

Network health calculated based on multiple factors.

**Factors:**
- **Availability** - % of nodes responding
- **Version Health** - % of nodes on latest version
- **Geographic Distribution** - How spread out nodes are

**Scoring:**
- 90-100: Excellent (green)
- 70-89: Good (yellow)
- 0-69: Needs attention (red)

**API endpoint:**
```
GET /api/pnodes/health
```

---

### 7. Auto-Refresh (Frontend)

Dashboard automatically refreshes data with user controls.

**Features:**
- 60-second countdown timer
- Pause/resume button
- Manual refresh button
- Visual countdown indicator

---

### 8. Responsive Design

Works on all screen sizes.

**Breakpoints:**
- Mobile: < 640px
- Tablet: 640px - 1024px
- Desktop: > 1024px

**Adaptations:**
- Navigation collapses to icons on mobile
- Table becomes scrollable horizontally
- Cards stack vertically on small screens

---

## Database Schema

### pnodes table
```sql
CREATE TABLE pnodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pubkey TEXT UNIQUE NOT NULL,
  address TEXT,
  version TEXT,
  storage_committed BIGINT,
  storage_used BIGINT,
  uptime BIGINT,
  is_public BOOLEAN DEFAULT FALSE,
  rpc_port INTEGER DEFAULT 6000,
  observation_count INTEGER DEFAULT 1,
  first_seen TIMESTAMP DEFAULT NOW(),
  last_seen TIMESTAMP DEFAULT NOW(),
  -- Geolocation
  country TEXT,
  city TEXT,
  region TEXT,
  latitude REAL,
  longitude REAL,
  country_flag TEXT
);
```

### snapshots table
```sql
CREATE TABLE snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  taken_at TIMESTAMP DEFAULT NOW(),
  source_node TEXT,
  pnodes_observed INTEGER,
  collection_time_ms INTEGER
);
```

---

## API Rate Limits

| Endpoint Pattern | Limit |
|-----------------|-------|
| `/api/*` | 100 requests/minute |
| `/health` | Unlimited |
| `/api/export/*` | 10 requests/minute |

---

## Error Handling

All API errors return consistent format:

```json
{
  "error": "Error message",
  "statusCode": 400
}
```

Common status codes:
- 400 - Bad request (invalid parameters)
- 404 - Not found
- 429 - Rate limit exceeded
- 500 - Internal server error
