import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { config } from '../config/index.js';
import * as schema from './schema.js';

// Parse database URL to extract database name
function parseDatabaseUrl(url: string): { baseUrl: string; databaseName: string } {
  try {
    // eslint-disable-next-line no-undef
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
    const match = url.match(/postgresql:\/\/([^/]+)\/(.+)/);
    if (match) {
      const hostPart = match[1];
      const dbName = match[2];
      if (hostPart && dbName) {
        return {
          baseUrl: `postgresql://${hostPart}/postgres`,
          databaseName: dbName,
        };
      }
    }
    throw new Error('Invalid DATABASE_URL format');
  }
}

// Check if database exists (currently unused but kept for potential future use)
// eslint-disable-next-line @typescript-eslint/no-unused-vars
async function checkDatabaseExists(): Promise<boolean> {
  try {
    const { baseUrl, databaseName } = parseDatabaseUrl(config.databaseUrl);
    const adminClient = postgres(baseUrl, {
      max: 1,
      connect_timeout: 5,
    });

    const result = await adminClient`
      SELECT 1 FROM pg_database WHERE datname = ${databaseName}
    `;

    await adminClient.end();
    return result.length > 0;
  } catch {
    // If we can't check, assume it doesn't exist
    return false;
  }
}

// Create postgres connection
const client = postgres(config.databaseUrl, {
  max: 10,
  idle_timeout: 20,
  connect_timeout: 10,
  onnotice: () => {}, // Suppress notices
});

// Test database connection and check if database exists
let databaseChecked = false;
async function verifyDatabaseConnection(): Promise<void> {
  if (databaseChecked) return;

  try {
    // Try a simple query to test connection
    await client`SELECT 1`;
    databaseChecked = true;
  } catch (err: unknown) {
    databaseChecked = true; // Mark as checked to avoid infinite loops

    if (err && typeof err === 'object' && 'code' in err) {
      const errorCode = err.code as string;
      const errorMessage = err instanceof Error ? err.message : String(err);

      if (errorCode === '3D000' || errorMessage.includes('does not exist')) {
        // Database doesn't exist
        const { databaseName } = parseDatabaseUrl(config.databaseUrl);
        console.error('\n❌ Database Error: Database does not exist!');
        console.error(`   Database "${databaseName}" was not found.`);
        console.error('\n   To fix this, run the setup script:');
        console.error('     npm run setup:db');
        console.error('   Or manually create the database:');
        console.error(`     createdb ${databaseName}`);
        console.error('   Then run migrations:');
        console.error('     npm run db:push');
        console.error('\n');
        process.exit(1);
      } else if (errorCode === 'ECONNREFUSED' || errorMessage.includes('ECONNREFUSED')) {
        console.error('\n❌ Database Connection Error: Cannot connect to PostgreSQL!');
        console.error('   Please ensure PostgreSQL is running and accessible.');
        console.error(`   Connection string: ${config.databaseUrl.replace(/:[^:@]+@/, ':****@')}`);
        console.error('\n');
        process.exit(1);
      } else if (errorCode === '28P01' || errorMessage.includes('password authentication')) {
        console.error('\n❌ Database Authentication Error: Invalid credentials!');
        console.error('   Please check your DATABASE_URL credentials.');
        console.error('\n');
        process.exit(1);
      }
    }

    // Re-throw if it's not a known error
    throw err;
  }
}

// Verify connection on import (but don't block)
verifyDatabaseConnection().catch(() => {
  // Error handling is done in verifyDatabaseConnection
});

// Create drizzle instance
export const db = drizzle(client, { schema });

// Export schema for convenience
export * from './schema.js';

// Close database connection
export async function closeDb() {
  await client.end();
  console.log('Database connection closed');
}

