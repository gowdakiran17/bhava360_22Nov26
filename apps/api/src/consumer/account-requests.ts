import type { PoolClient } from 'pg';
import { invalid, type Body } from './common';

export async function submitAccountRequest(db: PoolClient, user: string, body: Body) {
  const { kind } = body;
  if (kind !== 'export' && kind !== 'delete') return invalid();

  // The caller holds the user row lock. Retries cannot create duplicate pending requests.
  const existing = await db.query<{ id: string; status: string }>(
    "SELECT id,status FROM data_requests WHERE user_id=$1 AND kind=$2 AND status='pending' ORDER BY created_at LIMIT 1",
    [user, kind],
  );
  const entry = existing.rows[0] ?? (await db.query<{ id: string; status: string }>(
    "INSERT INTO data_requests(user_id,kind,status,due_at) VALUES($1,$2,'pending',now()+make_interval(days => $3)) RETURNING id,status",
    [user, kind, kind === 'delete' ? 30 : 1],
  )).rows[0];

  if (kind === 'delete') {
    await db.query(
      "UPDATE users SET deactivated_at=now(),delete_by=now()+interval '30 days' WHERE id=$1",
      [user],
    );
    await db.query('UPDATE sessions SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL', [user]);
  }

  return { id: entry.id, status: entry.status };
}
