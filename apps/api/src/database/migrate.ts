// Applies pending migrations and exits. Run as its own step before a new version starts.
import { join } from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { loadLocalSettings } from '../config/env.js';

loadLocalSettings();
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');

const db = drizzle(url);
try {
  await migrate(db, {
    migrationsFolder: join(import.meta.dirname, '../../drizzle'),
  });
  console.log('Database is up to date.');
} finally {
  await db.$client.end();
}
