import type { PoolClient } from 'pg';
import { ApiError, invalid, text, type Body } from './common';

const channels = ['morning', 'reminders', 'rahu', 'festivals'];

export async function notificationOptions(db: PoolClient, user: string, method: string, body: Body) {
  if (method === 'POST') {
    const channel = text(body.channel);
    if (!channels.includes(channel) || typeof body.enabled !== 'boolean') return invalid();
    await db.query(
      `INSERT INTO notification_preferences(user_id,channel,enabled) VALUES ($1,$2,$3)
       ON CONFLICT (user_id,channel) DO UPDATE SET enabled=excluded.enabled`,
      [user, channel, body.enabled],
    );
  } else if (method !== 'GET') throw new ApiError(405, 'invalid');
  const { rows } = await db.query<{ channel: string; enabled: boolean }>(
    'SELECT channel,enabled FROM notification_preferences WHERE user_id=$1 AND channel=ANY($2::text[])',
    [user, channels],
  );
  return Object.fromEntries(channels.map(key => [key, rows.find(row => row.channel === key)?.enabled ?? false]));
}

export async function receiveSupport(db: PoolClient, user: string, body: Body) {
  const topic = text(body.topic);
  const message = text(body.message, 2000);
  if (!['chart', 'account', 'payments', 'other'].includes(topic) || message.includes('\0')) return invalid();
  // Requests for this account are serialized by the authenticated transaction.
  const { rows } = await db.query(
    `SELECT count(*)::int AS used FROM feedback WHERE user_id=$1 AND category LIKE 'support-%'
     AND created_at > now() - interval '1 hour'`, [user],
  );
  if (rows[0].used >= 5) throw new ApiError(429, 'invalid');
  await db.query('INSERT INTO feedback(user_id,category,body) VALUES ($1,$2,$3)', [user, 'support-' + topic, message]);
  return { received: true };
}
