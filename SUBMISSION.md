# Xandeum pNode Analytics Platform

> A real-time analytics dashboard for monitoring Xandeum pNodes on the network

## 🌐 Live Demo

| Component | URL |
|-----------|-----|
| **Frontend** | [https://xandeum-analytics-board.vercel.app](https://xandeum-analytics-board.vercel.app) |
| **Backend API** | [http://65.20.107.231:3000](http://65.20.107.231:3000) |
| **GitHub** | [https://github.com/rootkit-io/Xandeum-backend](https://github.com/rootkit-io/Xandeum-backend) |

---

## 🎯 Project Overview

This platform provides comprehensive monitoring and analytics for Xandeum pNodes, similar to how Solana has validator dashboards. Users can:

- **View all pNodes** on the network with real-time statistics
- **Track storage commitments** and usage across the network
- **Monitor uptime** and performance of individual nodes
- **See geographic distribution** of nodes worldwide
- **Export data** in CSV/JSON formats for further analysis
- **Make informed staking decisions** based on node performance

---

## ✨ Key Features

### 📊 Real-Time Dashboard
- Live pNode statistics refreshed every 60 seconds
- Network-wide metrics (total storage, node count, uptime)
- Auto-refresh with countdown timer and manual refresh option

### 🏆 Storage Ranking
- pNodes ranked by storage committed to the network
- Top 3 podium display with medals (🥇🥈🥉)
- Sortable by storage, uptime, or observation count
- Public/private node indicators

### 🌍 Geographic Data
- IP geolocation for all pNodes
- Country flags and location display
- Helps users understand network decentralization

### 📈 Network Statistics
- Total pNodes count (public vs private)
- Total storage committed and used
- Average uptime across the network
- Historical snapshot data

### 💾 Data Export
- Export pNode data to CSV or JSON
- Includes all node metrics and geolocation
- Useful for external analysis and reporting

### 🔄 Snapshot Collection
- Collects data every 15 minutes from pRPC
- Stores historical data for trend analysis
- Tracks node appearances over time

### 🤖 AI Assistant (NEW!)
- Powered by Llama 3.3 70B via Groq (FREE)
- Ask questions about pNodes, staking, network health
- Get personalized staking recommendations
- Natural language search for nodes
- Context-aware responses using live data

---

## 🛠 Tech Stack

### Frontend
| Technology | Purpose |
|------------|---------|
| Next.js 15 | React framework |
| TypeScript | Type safety |
| TailwindCSS | Styling |
| Framer Motion | Animations |
| React Query | Data fetching & caching |
| Vercel AI SDK | AI chat streaming |
| Groq (Llama 3.3) | FREE AI inference |
| React Icons | Icon library |

### Backend
| Technology | Purpose |
|------------|---------|
| Node.js 22 | Runtime |
| TypeScript | Type safety |
| Fastify 5 | Web framework |
| PostgreSQL | Database (Supabase) |
| Drizzle ORM | Database queries |
| Axios | pRPC requests |
| geoip-lite | IP geolocation |
| node-cron | Scheduled jobs |

### Infrastructure
| Service | Purpose |
|---------|---------|
| Vercel | Frontend hosting |
| Vultr VPS | Backend hosting |
| Supabase | PostgreSQL database |
| PM2 | Process management |

---

## 🏗 Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│                 │     │                 │     │                 │
│  Next.js App    │────▶│  Fastify API    │────▶│  PostgreSQL     │
│  (Vercel)       │     │  (Vultr VPS)    │     │  (Supabase)     │
│                 │     │                 │     │                 │
└─────────────────┘     └────────┬────────┘     └─────────────────┘
                                 │
                                 │ Every 15 min
                                 ▼
                        ┌─────────────────┐
                        │                 │
                        │  Xandeum pRPC   │
                        │  Seed Nodes     │
                        │  (Port 6000)    │
                        │                 │
                        └─────────────────┘
```

### Data Flow

1. **Collector Job** runs every 15 minutes
2. Fetches `get-pods-with-stats` from pRPC seed nodes
3. Performs IP geolocation lookup for each pNode
4. Stores/updates pNode data in PostgreSQL
5. Creates snapshot records for historical tracking
6. Frontend fetches data via REST API
7. React Query caches and auto-refreshes

---

## 📡 API Endpoints

### Core Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/stats` | Network-wide statistics |
| GET | `/api/pnodes` | List all pNodes with pagination |
| GET | `/api/pnodes/:pubkey` | Single pNode details |
| GET | `/api/pnodes/ranking` | Ranked pNodes by metric |

### Analytics Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/pnodes/health` | Network health metrics |
| GET | `/api/pnodes/ranked` | pNodes with ranking scores |
| GET | `/api/pnodes/geographic` | Geographic distribution |

### Export Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/export/pnodes?format=csv` | Export all pNodes as CSV |
| GET | `/api/export/pnodes?format=json` | Export all pNodes as JSON |

### Health Check

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Server health status |

---

## 🚀 Quick Start

### Prerequisites
- Node.js 20+
- PostgreSQL (or Supabase account)
- Git

### Backend Setup

```bash
# Clone the repository
git clone https://github.com/rootkit-io/Xandeum-backend.git
cd Xandeum-backend

# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env with your DATABASE_URL

# Setup database
npm run setup:db

# Start development server
npm run dev
```

### Frontend Setup

```bash
cd frontend

# Install dependencies (uses bun)
bun install

# Configure environment
echo "NEXT_PUBLIC_API_URL=http://localhost:3000" > .env.local

# Start development server
bun dev
```

### Environment Variables

**Backend (.env)**
```env
PORT=3000
HOST=0.0.0.0
DATABASE_URL=postgresql://user:pass@host:5432/db
SEED_NODES=192.190.136.36,45.151.122.71,173.212.207.32
```

**Frontend (.env.local)**
```env
NEXT_PUBLIC_API_URL=http://65.20.107.231:3000

# AI Assistant (FREE - get key at https://console.groq.com/keys)
GROQ_API_KEY=gsk_...
```

---

## 📸 Screenshots

### Storage Ranking Dashboard
![Ranking](docs/screenshots/ranking.png)
*pNodes ranked by storage with top 3 podium*

### Network Statistics
![Stats](docs/screenshots/stats.png)
*Network-wide metrics and trends*

### pNode List
![pNodes](docs/screenshots/pnodes.png)
*All pNodes with filtering and search*

---

## 🎨 Design Highlights

- **Glassmorphism UI** - Modern frosted glass design
- **3D Background** - Interactive Spline scene
- **Smooth Animations** - Framer Motion transitions
- **Responsive** - Works on mobile and desktop
- **Dark Theme** - Easy on the eyes

---

## 🔮 Future Improvements

- [ ] RPC accessibility testing for public nodes
- [ ] Geographic distribution map visualization
- [ ] Performance trend charts over time
- [ ] Node comparison tool
- [ ] Email/webhook alerts for node status changes
- [x] ~~Staking recommendations based on performance~~ ✅ (AI Assistant)

---

## 👨‍💻 Author

Built for the [Xandeum pNode Analytics Bounty](https://earn.superteam.fun/listing/build-analytics-platform-for-xandeum-pnodes) on Superteam Earn.

---

## 📄 License

MIT License - see [LICENSE](LICENSE) file for details.
