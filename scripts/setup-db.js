#!/usr/bin/env node

/**
 * Database Setup Script
 * 
 * This script:
 * 1. Connects to PostgreSQL (using default 'postgres' database)
 * 2. Creates the target database if it doesn't exist
 * 3. Runs database migrations using drizzle-kit push
 */

import 'dotenv/config';
import postgres from 'postgres';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, '..');

// Parse database URL to extract database name and create admin connection
function parseDatabaseUrl(url) {
  try {
    const urlObj = new URL(url);
    const databaseName = urlObj.pathname.slice(1); // Remove leading '/'
    // Create base URL without database name
    urlObj.pathname = '/postgres'; // Connect to default postgres database
    return {
      baseUrl: urlObj.toString(),
      databaseName,
    };
  } catch {
    // Fallback parsing for non-URL format
    const match = url.match(/postgresql:\/\/([^\/]+)\/(.+)/);
    if (match) {
      return {
        baseUrl: `postgresql://${match[1]}/postgres`,
        databaseName: match[2],
      };
    }
    throw new Error('Invalid DATABASE_URL format');
  }
}

async function setupDatabase() {
  const databaseUrl = process.env.DATABASE_URL || 'postgresql://localhost:5432/xandeum_analytics';
  
  console.log('🔧 Setting up database...\n');

  try {
    const { baseUrl, databaseName } = parseDatabaseUrl(databaseUrl);
    
    console.log(`📊 Target database: ${databaseName}`);
    console.log(`🔌 Connecting to PostgreSQL...`);

    // Connect to PostgreSQL using default 'postgres' database
    const adminClient = postgres(baseUrl, {
      max: 1,
      connect_timeout: 10,
    });

    // Check if database exists
    const result = await adminClient`
      SELECT 1 FROM pg_database WHERE datname = ${databaseName}
    `;

    if (result.length > 0) {
      console.log(`✅ Database "${databaseName}" already exists`);
    } else {
      console.log(`📝 Creating database "${databaseName}"...`);
      // Escape database name to prevent SQL injection
      const escapedDbName = databaseName.replace(/"/g, '""');
      await adminClient.unsafe(`CREATE DATABASE "${escapedDbName}"`);
      console.log(`✅ Database "${databaseName}" created successfully`);
    }

    await adminClient.end();
    console.log('\n📦 Running database migrations...\n');

    // Run drizzle-kit push to apply schema
    try {
      process.chdir(projectRoot);
      execSync('npm run db:push', { 
        stdio: 'inherit',
        env: { ...process.env, DATABASE_URL: databaseUrl }
      });
      console.log('\n✅ Database setup complete!');
      console.log('\n🚀 You can now start the server with: npm run dev\n');
    } catch (migrationError) {
      const errorMessage = migrationError instanceof Error ? migrationError.message : String(migrationError);
      console.error('\n❌ Migration failed:', errorMessage);
      console.error('\n   You can try running migrations manually:');
      console.error('     npm run db:push');
      process.exit(1);
    }
  } catch (error) {
    console.error('\n❌ Database setup failed!');
    
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorCode = (error && typeof error === 'object' && 'code' in error) ? error.code : '';
    const errorStack = error instanceof Error ? error.stack : '';
    
    // Show more detailed error information
    if (!errorMessage || errorMessage.trim() === '') {
      console.error('   Unknown error occurred. Details:');
      if (errorCode) console.error(`   Error code: ${errorCode}`);
      if (errorStack) console.error(`   Stack: ${errorStack.split('\n')[0]}`);
    }
    
    if (errorMessage.includes('ECONNREFUSED') || errorCode === 'ECONNREFUSED') {
      console.error('   Cannot connect to PostgreSQL. Please ensure:');
      console.error('   1. PostgreSQL is installed and running');
      console.error('   2. Connection string is correct in DATABASE_URL');
      console.error(`   3. Current DATABASE_URL: ${databaseUrl.replace(/:[^:@]+@/, ':****@')}`);
      console.error('\n   To start PostgreSQL:');
      console.error('     # macOS (Homebrew)');
      console.error('     brew services start postgresql');
      console.error('     # Linux (systemd)');
      console.error('     sudo systemctl start postgresql');
    } else if (errorMessage.includes('password authentication') || errorCode === '28P01') {
      console.error('   Authentication failed. Please check your DATABASE_URL credentials.');
      console.error(`   Current DATABASE_URL: ${databaseUrl.replace(/:[^:@]+@/, ':****@')}`);
    } else if (errorMessage.includes('does not exist') || errorCode === '3D000') {
      console.error('   Database does not exist. This should be handled by the script.');
    } else {
      console.error('   Error:', errorMessage || 'Unknown error');
      if (errorCode) console.error(`   Error code: ${errorCode}`);
    }
    
    console.error('\n   Example DATABASE_URL format:');
    console.error('     postgresql://username:password@localhost:5432/xandeum_analytics');
    console.error('\n   Make sure you have a .env file with DATABASE_URL set, or export it:');
    console.error('     export DATABASE_URL="postgresql://postgres:password@localhost:5432/xandeum_analytics"\n');
    process.exit(1);
  }
}

setupDatabase();
