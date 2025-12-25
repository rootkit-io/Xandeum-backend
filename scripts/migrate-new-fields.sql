-- Migration: Add geolocation, health scoring, and anomalies support
-- Run this migration to add new fields for the enhanced analytics features

-- Add geolocation fields to pnodes table
ALTER TABLE pnodes ADD COLUMN IF NOT EXISTS country TEXT;
ALTER TABLE pnodes ADD COLUMN IF NOT EXISTS city TEXT;
ALTER TABLE pnodes ADD COLUMN IF NOT EXISTS latitude REAL;
ALTER TABLE pnodes ADD COLUMN IF NOT EXISTS longitude REAL;
ALTER TABLE pnodes ADD COLUMN IF NOT EXISTS isp TEXT;

-- Add health scoring fields to pnodes table
ALTER TABLE pnodes ADD COLUMN IF NOT EXISTS health_score INTEGER;
ALTER TABLE pnodes ADD COLUMN IF NOT EXISTS avg_response_time REAL;

-- Create indexes for new fields
CREATE INDEX IF NOT EXISTS pnodes_country_idx ON pnodes(country);
CREATE INDEX IF NOT EXISTS pnodes_health_score_idx ON pnodes(health_score);

-- Create anomalies table
CREATE TABLE IF NOT EXISTS anomalies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type TEXT NOT NULL,
    severity TEXT NOT NULL,
    affected_nodes INTEGER,
    description TEXT,
    metadata JSONB,
    is_active BOOLEAN NOT NULL DEFAULT true,
    detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

-- Create indexes for anomalies table
CREATE INDEX IF NOT EXISTS anomalies_type_idx ON anomalies(type);
CREATE INDEX IF NOT EXISTS anomalies_severity_idx ON anomalies(severity);
CREATE INDEX IF NOT EXISTS anomalies_active_idx ON anomalies(is_active);
CREATE INDEX IF NOT EXISTS anomalies_detected_at_idx ON anomalies(detected_at);

-- Verify migration
DO $$
BEGIN
    RAISE NOTICE 'Migration complete. New fields added:';
    RAISE NOTICE '  - pnodes.country, city, latitude, longitude, isp (geolocation)';
    RAISE NOTICE '  - pnodes.health_score, avg_response_time (health scoring)';
    RAISE NOTICE '  - anomalies table (anomaly detection)';
END $$;
