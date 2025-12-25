#!/usr/bin/env node

/**
 * Quick script to check if database tables exist
 */

import 'dotenv/config';
import postgres from 'postgres';

async function checkTables() {
  const databaseUrl = process.env.DATABASE_URL;
  
  if (!databaseUrl) {
    console.error('❌ DATABASE_URL not set in .env file');
    process.exit(1);
  }

  try {
    const client = postgres(databaseUrl, {
      max: 1,
      connect_timeout: 10,
    });

    const result = await client`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_type = 'BASE TABLE'
      ORDER BY table_name;
    `;

    await client.end();

    const expectedTables = [
      'pnodes',
      'pnode_stats',
      'pnode_events',
      'alerts',
      'alert_notifications',
      'credits_history'
    ];

    const existingTables = result.map(row => row.table_name);
    const missingTables = expectedTables.filter(t => !existingTables.includes(t));

    console.log('\n📊 Database Tables Status:\n');
    console.log(`Found ${existingTables.length} tables:`);
    existingTables.forEach(table => {
      console.log(`  ✅ ${table}`);
    });

    if (missingTables.length > 0) {
      console.log(`\n❌ Missing ${missingTables.length} tables:`);
      missingTables.forEach(table => {
        console.log(`  ⚠️  ${table}`);
      });
      console.log('\n💡 Run migrations: npm run db:push');
      process.exit(1);
    } else {
      console.log('\n✅ All tables exist! Database is ready.');
      process.exit(0);
    }
  } catch (error) {
    console.error('\n❌ Error checking tables:', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

checkTables();




