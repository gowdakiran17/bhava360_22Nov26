import { Pool, type PoolClient } from 'pg';

export function configuredDatabasePool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return undefined;
  return new Pool({ connectionString });
}

export async function transaction<T>(
  pool: Pool,
  work: (db: PoolClient) => Promise<T>,
) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const result = await work(db);
    await db.query('COMMIT');
    return result;
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}
