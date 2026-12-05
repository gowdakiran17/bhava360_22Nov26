import type { Pool, PoolClient } from 'pg';
import type { PhrasingPort } from '@bhava360/ai';
import type { Locale } from '@bhava360/i18n';
import { calendarDate, calendarWindow } from '@bhava360/core';
import { askInstant, buildAsk } from './ask';
import { ApiError, text, transaction, uuid, type Body } from './common';
import type { HomeProfile } from './home';

export const dailyLimit = 5;
const burstLimit = 3;
const burstMs = 2_000;
const ist = 'Asia/Kolkata';
const sessions = new Map<string, { ends: number; used: number; recent: number[] }>();
let nextSweep = 0;

export async function prepareAsk(
  pool: Pool,
  db: PoolClient,
  session: { id: string; user_id: string },
  profile: HomeProfile,
  body: Body,
  { locale, approved, enabled, environment, pin, phrasingPort }: {
    locale: Locale;
    approved: ReadonlySet<string>;
    enabled: boolean;
    environment: string;
    pin: string | null;
    phrasingPort?: PhrasingPort;
  },
) {
  const question = text(body.question, 1000);
  const threadId = body.threadId === undefined ? undefined : uuid(body.threadId);
  const now = new Date();
  askInstant(pin, environment, profile.timeZone, now);
  if (!enabled) return async () => ({
    ...await buildAsk(profile, question, locale, approved, false, environment, pin, now),
    threadId: null, answerId: null, remaining: null,
  });

  if (threadId && !(await db.query(
    'SELECT id FROM ask_threads WHERE id=$1 AND profile_id=$2',
    [threadId, profile.id],
  )).rowCount) throw new ApiError(404, 'missing');

  const localDay = calendarDate({ instantUtc: now.toISOString(), timeZone: ist });
  const bounds = calendarWindow(localDay, 'day', ist);
  const stamp = now.getTime();
  const end = Date.parse(bounds.endUtc);
  if (stamp >= nextSweep) {
    for (const [id, entry] of sessions)
      if (entry.ends <= stamp && entry.recent.every(time => time <= stamp - burstMs)) sessions.delete(id);
    nextSweep = stamp + 60_000;
  }
  const previous = sessions.get(session.id);
  const entry = previous?.ends === end ? previous : { ends: end, used: 0, recent: previous?.recent ?? [] };
  entry.recent = entry.recent.filter(time => time > stamp - burstMs);
  if (entry.used >= dailyLimit || entry.recent.length >= burstLimit)
    throw new ApiError(429, 'askLimit');

  // The consumer transaction holds the user row lock, including across that user's sessions.
  const result = await db.query<{ used: number }>(
    `SELECT count(*)::int AS used FROM ask_messages m
    JOIN ask_threads t ON t.id=m.thread_id
    JOIN profiles p ON p.id=t.profile_id
    WHERE p.user_id=$1 AND m.speaker='user' AND m.created_at >= $2 AND m.created_at < $3`,
    [session.user_id, bounds.startUtc, bounds.endUtc],
  );
  const used = result.rows[0].used;
  if (used >= dailyLimit) throw new ApiError(429, 'askLimit');
  const context = threadId
    ? (await db.query<{ body: string }>(
      `SELECT body FROM ask_messages WHERE thread_id=$1 AND speaker='user'
      ORDER BY created_at DESC, id DESC LIMIT $2`,
      [threadId, dailyLimit],
    )).rows.map(row => row.body)
    : [];
  const thread = threadId ?? (await db.query<{ id: string }>(
    'INSERT INTO ask_threads(profile_id) VALUES ($1) RETURNING id', [profile.id],
  )).rows[0].id;
  const reservation = (await db.query<{ id: string }>(
    "INSERT INTO ask_messages(thread_id,speaker,body,created_at) VALUES ($1,'user',$2,$3) RETURNING id",
    [thread, question, now],
  )).rows[0].id;
  entry.used++;
  entry.recent.push(stamp);
  sessions.set(session.id, entry);

  // Engine work and the optional phrasing call happen after the reservation commits.
  return async () => {
    try {
      const reply = await buildAsk(profile, question, locale, approved, enabled, environment, pin, now, phrasingPort, context);
      const answer = reply.feed?.text ? await pool.query<{ id: string }>(
        `INSERT INTO ask_messages(thread_id,speaker,body)
         SELECT id,'assistant',$2 FROM ask_threads WHERE id=$1 FOR KEY SHARE RETURNING id`,
        [thread, reply.feed.text],
      ) : null;
      return { ...reply, threadId: thread, answerId: answer?.rows[0]?.id ?? null, remaining: dailyLimit - used - 1 };
    } catch (error) {
      await transaction(pool, async client => {
        await client.query('DELETE FROM ask_messages WHERE id=$1', [reservation]);
        if (!threadId) await client.query('DELETE FROM ask_threads WHERE id=$1', [thread]);
      });
      entry.used--;
      throw error;
    }
  };
}
