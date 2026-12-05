import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

async function bootstrap() {
  if (process.env.APP_ENV !== 'test') return;

  const require = createRequire(new URL('../packages/db/package.json', import.meta.url));
  const { Client } = require('pg');
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is required');

  const client = new Client({ connectionString });
  try {
    await client.connect();
    const { rows: [database] } = await client.query('SELECT current_database() AS name');
    if (database.name !== 'bhava360') return;

    // Keep other starts out until both transactions finish. Closing the
    // connection releases this lock, including after a rollback.
    await client.query("SELECT pg_advisory_lock(hashtext('bhava360.db.migrations'))");
    await client.query('SET search_path TO public');
    const { rows: [ledger] } = await client.query(
      "SELECT to_regclass('public.bhava_migrations') IS NOT NULL AS present",
    );
    if (ledger.present) {
      const { rowCount } = await client.query('SELECT 1 FROM public.bhava_migrations LIMIT 1');
      if (rowCount > 0) return;
    }

    await client.query('BEGIN');
    await client.query('CREATE TABLE IF NOT EXISTS public.bhava_migrations (version integer PRIMARY KEY)');
    for (const version of [1, 2, 3]) {
      const migration = new URL(`../packages/db/drizzle/00${version}.up.sql`, import.meta.url);
      await client.query(await readFile(migration, 'utf8'));
      await client.query('INSERT INTO public.bhava_migrations VALUES ($1)', [version]);
    }
    await client.query('COMMIT');

    try {
      const seed = await readFile(new URL('./render-test-seed.sql', import.meta.url), 'utf8');
      await client.query('BEGIN');
      await client.query(seed);
      await client.query('COMMIT');
    } catch {
      console.error('Render test seed failed after migrations committed. Retry only the seed transaction.');
      process.exitCode = 1;
    }
  } finally {
    // Disconnecting also rolls back any uncommitted work.
    await client.end();
  }
}

try {
  await bootstrap();
} catch {
  console.error('Render test database bootstrap failed.');
  process.exitCode = 1;
}
