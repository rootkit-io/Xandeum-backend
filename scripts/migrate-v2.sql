-- Migration script for pNode Analytics v2.0
-- Clean schema with only raw pRPC data
-- Run this AFTER backing up your database

-- ============================================
-- STEP 1: Drop old tables (if starting fresh)
-- ============================================
-- WARNING: This will delete all existing data!
-- Comment out if you want to preserve old data

DROP TABLE IF EXISTS alert_notifications CASCADE;
DROP TABLE IF EXISTS alerts CASCADE;
DROP TABLE IF EXISTS pnode_events CASCADE;
DROP TABLE IF EXISTS pnode_stats CASCADE;
DROP TABLE IF EXISTS credits_history CASCADE;
DROP TABLE IF EXISTS anomalies CASCADE;
DROP TABLE IF EXISTS pnode_observations CASCADE;
DROP TABLE IF EXISTS snapshots CASCADE;
DROP TABLE IF EXISTS pnodes CASCADE;

-- ============================================
-- STEP 2: Create new clean tables
-- ============================================

-- pNodes table - Current known pNodes
CREATE TABLE pnodes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pubkey TEXT NOT NULL UNIQUE,
    
    -- Latest observed values from pRPC
    address TEXT,
    version TEXT,
    storage_committed BIGINT,
    storage_used BIGINT,
    storage_usage_percent REAL,
    uptime_seconds BIGINT,
    last_seen_timestamp BIGINT,
    is_public BOOLEAN,
    rpc_port INTEGER,
    
    -- Observation tracking
    first_observed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_observed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    observation_count INTEGER NOT NULL DEFAULT 1,
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Snapshots table - Point-in-time network state
CREATE TABLE snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    taken_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Source tracking
    source_node TEXT,
    
    -- Summary stats
    total_pnodes_observed INTEGER NOT NULL DEFAULT 0,
    total_storage_committed BIGINT,
    total_storage_used BIGINT,
    
    -- Version distribution at snapshot time
    version_distribution JSONB,
    
    -- Optional: raw response for debugging
    raw_response JSONB
);

-- pNode Observations table - Per-pNode data in each snapshot
CREATE TABLE pnode_observations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    snapshot_id UUID NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
    pnode_id UUID NOT NULL REFERENCES pnodes(id) ON DELETE CASCADE,
    
    -- Raw values at this point in time
    address TEXT,
    version TEXT,
    storage_committed BIGINT,
    storage_used BIGINT,
    storage_usage_percent REAL,
    uptime_seconds BIGINT,
    reported_last_seen BIGINT,
    is_public BOOLEAN,
    
    observed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- STEP 3: Create indexes
-- ============================================

CREATE INDEX idx_pnodes_pubkey ON pnodes(pubkey);
CREATE INDEX idx_pnodes_storage_committed ON pnodes(storage_committed DESC);
CREATE INDEX idx_pnodes_last_observed ON pnodes(last_observed_at DESC);
CREATE INDEX idx_pnodes_version ON pnodes(version);

CREATE INDEX idx_snapshots_taken_at ON snapshots(taken_at DESC);

CREATE INDEX idx_observations_snapshot ON pnode_observations(snapshot_id);
CREATE INDEX idx_observations_pnode ON pnode_observations(pnode_id);
CREATE INDEX idx_observations_observed_at ON pnode_observations(observed_at DESC);

-- ============================================
-- VERIFICATION
-- ============================================

-- Check tables were created
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('pnodes', 'snapshots', 'pnode_observations');

-- Should return 3 rows
