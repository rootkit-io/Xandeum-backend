-- Migration v3: Add geolocation, badges, and ranking features
-- Run this on your Supabase database

-- Add geolocation columns to pnodes table
ALTER TABLE pnodes ADD COLUMN IF NOT EXISTS country TEXT;
ALTER TABLE pnodes ADD COLUMN IF NOT EXISTS city TEXT;
ALTER TABLE pnodes ADD COLUMN IF NOT EXISTS region TEXT;
ALTER TABLE pnodes ADD COLUMN IF NOT EXISTS latitude REAL;
ALTER TABLE pnodes ADD COLUMN IF NOT EXISTS longitude REAL;
ALTER TABLE pnodes ADD COLUMN IF NOT EXISTS country_flag TEXT;

-- Create index on country for geographic queries
CREATE INDEX IF NOT EXISTS pnodes_country_idx ON pnodes(country);

-- Create node_badges table
CREATE TABLE IF NOT EXISTS node_badges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pnode_id UUID NOT NULL REFERENCES pnodes(id) ON DELETE CASCADE,
    badge_type TEXT NOT NULL,
    badge_name TEXT NOT NULL,
    badge_description TEXT,
    earned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create indexes for node_badges
CREATE INDEX IF NOT EXISTS node_badges_pnode_idx ON node_badges(pnode_id);
CREATE INDEX IF NOT EXISTS node_badges_type_idx ON node_badges(badge_type);
CREATE INDEX IF NOT EXISTS node_badges_active_idx ON node_badges(is_active);

-- Create ranking_snapshots table for historical ranking data
CREATE TABLE IF NOT EXISTS ranking_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pnode_id UUID NOT NULL REFERENCES pnodes(id) ON DELETE CASCADE,
    rank INTEGER NOT NULL,
    score INTEGER NOT NULL,
    snapshot_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create indexes for ranking_snapshots
CREATE INDEX IF NOT EXISTS ranking_snapshots_pnode_idx ON ranking_snapshots(pnode_id);
CREATE INDEX IF NOT EXISTS ranking_snapshots_date_idx ON ranking_snapshots(snapshot_date);
CREATE INDEX IF NOT EXISTS ranking_snapshots_rank_idx ON ranking_snapshots(rank);

-- Output confirmation
SELECT 'Migration v3 complete: Added geolocation, badges, and ranking features' as status;
