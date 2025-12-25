#!/usr/bin/env node

/**
 * Direct migration script - runs SQL directly without interactive prompts
 */

import 'dotenv/config';
import postgres from 'postgres';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function runMigration() {
  const databaseUrl = process.env.DATABASE_URL;
  
  if (!databaseUrl) {
    console.error('❌ DATABASE_URL not set in .env file');
    process.exit(1);
  }

  console.log('🔧 Running database migration...\n');

  try {
    const client = postgres(databaseUrl, {
      max: 1,
      connect_timeout: 10,
    });

    // SQL statements from the schema
    const sqlStatements = `
      CREATE TABLE IF NOT EXISTS "pnodes" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "pubkey" text NOT NULL,
        "ip_address" text,
        "port" integer,
        "version" text,
        "status" text DEFAULT 'unknown' NOT NULL,
        "credits" integer DEFAULT 0,
        "credits_rank" integer,
        "credits_updated_at" timestamp with time zone,
        "uptime_percentage" real DEFAULT 0,
        "total_checks" integer DEFAULT 0,
        "successful_checks" integer DEFAULT 0,
        "first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
        "last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
        "metadata" jsonb,
        "created_at" timestamp with time zone DEFAULT now() NOT NULL,
        "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
        CONSTRAINT "pnodes_pubkey_unique" UNIQUE("pubkey")
      );

      CREATE TABLE IF NOT EXISTS "pnode_stats" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "pnode_id" uuid NOT NULL,
        "cpu_usage" real,
        "memory_usage" real,
        "disk_usage" real,
        "total_storage" real,
        "used_storage" real,
        "files_count" integer,
        "bytes_received" real,
        "bytes_sent" real,
        "peers_count" integer,
        "uptime_seconds" integer,
        "requests_handled" integer,
        "raw_stats" jsonb,
        "recorded_at" timestamp with time zone DEFAULT now() NOT NULL
      );

      CREATE TABLE IF NOT EXISTS "pnode_events" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "pnode_id" uuid NOT NULL,
        "event_type" text NOT NULL,
        "previous_value" text,
        "new_value" text,
        "description" text,
        "metadata" jsonb,
        "occurred_at" timestamp with time zone DEFAULT now() NOT NULL
      );

      CREATE TABLE IF NOT EXISTS "alerts" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "name" text NOT NULL,
        "description" text,
        "metric_type" text NOT NULL,
        "condition" text NOT NULL,
        "threshold" real,
        "threshold_text" text,
        "pnode_id" uuid,
        "is_active" boolean DEFAULT true NOT NULL,
        "last_triggered_at" timestamp with time zone,
        "trigger_count" integer DEFAULT 0 NOT NULL,
        "created_at" timestamp with time zone DEFAULT now() NOT NULL,
        "updated_at" timestamp with time zone DEFAULT now() NOT NULL
      );

      CREATE TABLE IF NOT EXISTS "alert_notifications" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "alert_id" uuid NOT NULL,
        "pnode_id" uuid NOT NULL,
        "current_value" text NOT NULL,
        "message" text NOT NULL,
        "is_read" boolean DEFAULT false NOT NULL,
        "triggered_at" timestamp with time zone DEFAULT now() NOT NULL
      );

      CREATE TABLE IF NOT EXISTS "credits_history" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "pnode_id" uuid NOT NULL,
        "credits" integer NOT NULL,
        "previous_credits" integer,
        "credits_change" integer,
        "rank" integer,
        "recorded_at" timestamp with time zone DEFAULT now() NOT NULL
      );

      DO $$ BEGIN
        ALTER TABLE "pnode_stats" ADD CONSTRAINT "pnode_stats_pnode_id_pnodes_id_fk" FOREIGN KEY ("pnode_id") REFERENCES "public"."pnodes"("id") ON DELETE cascade ON UPDATE no action;
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;

      DO $$ BEGIN
        ALTER TABLE "pnode_events" ADD CONSTRAINT "pnode_events_pnode_id_pnodes_id_fk" FOREIGN KEY ("pnode_id") REFERENCES "public"."pnodes"("id") ON DELETE cascade ON UPDATE no action;
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;

      DO $$ BEGIN
        ALTER TABLE "alerts" ADD CONSTRAINT "alerts_pnode_id_pnodes_id_fk" FOREIGN KEY ("pnode_id") REFERENCES "public"."pnodes"("id") ON DELETE cascade ON UPDATE no action;
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;

      DO $$ BEGIN
        ALTER TABLE "alert_notifications" ADD CONSTRAINT "alert_notifications_alert_id_alerts_id_fk" FOREIGN KEY ("alert_id") REFERENCES "public"."alerts"("id") ON DELETE cascade ON UPDATE no action;
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;

      DO $$ BEGIN
        ALTER TABLE "alert_notifications" ADD CONSTRAINT "alert_notifications_pnode_id_pnodes_id_fk" FOREIGN KEY ("pnode_id") REFERENCES "public"."pnodes"("id") ON DELETE cascade ON UPDATE no action;
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;

      DO $$ BEGIN
        ALTER TABLE "credits_history" ADD CONSTRAINT "credits_history_pnode_id_pnodes_id_fk" FOREIGN KEY ("pnode_id") REFERENCES "public"."pnodes"("id") ON DELETE cascade ON UPDATE no action;
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;

      CREATE INDEX IF NOT EXISTS "pnodes_pubkey_idx" ON "pnodes" USING btree ("pubkey");
      CREATE INDEX IF NOT EXISTS "pnodes_status_idx" ON "pnodes" USING btree ("status");
      CREATE INDEX IF NOT EXISTS "pnodes_last_seen_idx" ON "pnodes" USING btree ("last_seen_at");
      CREATE INDEX IF NOT EXISTS "pnodes_credits_idx" ON "pnodes" USING btree ("credits");
      CREATE INDEX IF NOT EXISTS "pnodes_credits_rank_idx" ON "pnodes" USING btree ("credits_rank");
      CREATE INDEX IF NOT EXISTS "pnode_stats_pnode_id_idx" ON "pnode_stats" USING btree ("pnode_id");
      CREATE INDEX IF NOT EXISTS "pnode_stats_recorded_at_idx" ON "pnode_stats" USING btree ("recorded_at");
      CREATE INDEX IF NOT EXISTS "pnode_events_pnode_id_idx" ON "pnode_events" USING btree ("pnode_id");
      CREATE INDEX IF NOT EXISTS "pnode_events_type_idx" ON "pnode_events" USING btree ("event_type");
      CREATE INDEX IF NOT EXISTS "pnode_events_occurred_at_idx" ON "pnode_events" USING btree ("occurred_at");
      CREATE INDEX IF NOT EXISTS "alerts_active_idx" ON "alerts" USING btree ("is_active");
      CREATE INDEX IF NOT EXISTS "alerts_metric_type_idx" ON "alerts" USING btree ("metric_type");
      CREATE INDEX IF NOT EXISTS "alert_notifications_alert_id_idx" ON "alert_notifications" USING btree ("alert_id");
      CREATE INDEX IF NOT EXISTS "alert_notifications_read_idx" ON "alert_notifications" USING btree ("is_read");
      CREATE INDEX IF NOT EXISTS "alert_notifications_triggered_at_idx" ON "alert_notifications" USING btree ("triggered_at");
      CREATE INDEX IF NOT EXISTS "credits_history_pnode_id_idx" ON "credits_history" USING btree ("pnode_id");
      CREATE INDEX IF NOT EXISTS "credits_history_recorded_at_idx" ON "credits_history" USING btree ("recorded_at");
      CREATE INDEX IF NOT EXISTS "credits_history_credits_idx" ON "credits_history" USING btree ("credits");
    `;

    console.log('📦 Creating tables and indexes...\n');
    await client.unsafe(sqlStatements);
    
    await client.end();

    console.log('✅ Migration completed successfully!\n');
    console.log('📊 Created tables:');
    console.log('  - pnodes');
    console.log('  - pnode_stats');
    console.log('  - pnode_events');
    console.log('  - alerts');
    console.log('  - alert_notifications');
    console.log('  - credits_history\n');

    // Verify tables were created
    const verifyClient = postgres(databaseUrl, { max: 1 });
    const result = await verifyClient`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_type = 'BASE TABLE'
      ORDER BY table_name;
    `;
    await verifyClient.end();

    console.log(`✅ Verified: ${result.length} tables created in database\n`);
    
  } catch (error) {
    console.error('\n❌ Migration failed:', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

runMigration();




