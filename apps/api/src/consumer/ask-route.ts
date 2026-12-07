import type { Pool, PoolClient } from 'pg';
import type { PhrasingPort } from '@bhava360/ai';
import type { Locale } from '@bhava360/i18n';
import { calendarDate, calendarWindow } from '@bhava360/core';
import { askInstant, buildAsk } from './ask';
import { ApiError, invalid, text, transaction, uuid, type Body } from './common';
import type { HomeProfile } from './home';

export const dailyLimit = 5;
const burstLimit = 3;
const burstMs = 2_000;
const ist = 'Asia/Kolkata';
const sessions = new Map<string, number[]>();
let nextSweep = 0;

export type AskDailyUsage = { used: number; limit: number; resetAt: string };

export class AskRateLimitError extends ApiError {
  constructor(readonly daily: AskDailyUsage) {
    super(429, daily.used >= daily.limit ? 'askLimit' : 'askBurstLimit');
  }
}

export async function askDailyUsage(db: PoolClient, userId: string, now = new Date()): Promise<AskDailyUsage> {
  const day = calendarDate({ instantUtc: now.toISOString(), timeZone: ist });
  const { startUtc, endUtc } = calendarWindow(day, 'day', ist);
  const result = await db.query<{ used: number }>(
    `SELECT count(*)::int AS used FROM ask_messages m
    JOIN ask_threads t ON t.id=m.thread_id
    JOIN profiles p ON p.id=t.profile_id
    WHERE p.user_id=$1 AND m.speaker='user' AND m.created_at >= $2 AND m.created_at < $3`,
    [userId, startUtc, endUtc],
  );
  return { used: result.rows[0].used, limit: dailyLimit, resetAt: endUtc };
}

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
  if (body.save !== undefined && typeof body.save !== 'boolean') return invalid();
  const save = body.save !== false;
  const threadId = !save || body.threadId === undefined ? undefined : uuid(body.threadId);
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

  const stamp = now.getTime();
  if (stamp >= nextSweep) {
    for (const [id, recent] of sessions)
      if (recent.every(time => time <= stamp - burstMs)) sessions.delete(id);
    nextSweep = stamp + 60_000;
  }
  const recent = (sessions.get(session.id) ?? []).filter(time => time > stamp - burstMs);
  // The consumer transaction holds the user row lock, including across that user's sessions.
  const daily = await askDailyUsage(db, session.user_id, now);
  if (daily.used >= daily.limit || recent.length >= burstLimit) throw new AskRateLimitError(daily);
  const context = threadId
    ? (await db.query<{ body: string }>(
      `SELECT body FROM ask_messages WHERE thread_id=$1 AND speaker='user' AND body<>''
      ORDER BY created_at DESC, id DESC LIMIT $2`,
      [threadId, dailyLimit],
    )).rows.map(row => row.body)
    : [];
  const thread = threadId ?? (await db.query<{ id: string }>(
    'INSERT INTO ask_threads(profile_id) VALUES ($1) RETURNING id', [profile.id],
  )).rows[0].id;
  const reservation = (await db.query<{ id: string }>(
    "INSERT INTO ask_messages(thread_id,speaker,body,created_at) VALUES ($1,'user',$2,$3) RETURNING id",
    [thread, save ? question : '', now],
  )).rows[0].id;
  sessions.set(session.id, [...recent, stamp]);

  // Engine work and the optional phrasing call happen after the reservation commits.
  return async () => {
    try {
      const reply = await buildAsk(profile, question, locale, approved, enabled, environment, pin, now, phrasingPort, context);
      const answer = save && reply.feed?.text ? await pool.query<{ id: string }>(
        `INSERT INTO ask_messages(thread_id,speaker,body)
         SELECT t.id,'assistant',$2 FROM ask_threads t JOIN ask_messages m ON m.thread_id=t.id
         WHERE t.id=$1 AND m.id=$3 AND m.body<>'' FOR UPDATE OF m RETURNING id`,
        [thread, reply.feed.text, reservation],
      ) : null;
      return { ...reply, threadId: save ? thread : null, answerId: answer?.rows[0]?.id ?? null, remaining: daily.limit - daily.used - 1, daily: { ...daily, used: daily.used + 1 } };
    } catch (error) {
      await transaction(pool, async client => {
        await client.query('DELETE FROM ask_messages WHERE id=$1', [reservation]);
        if (!threadId) await client.query('DELETE FROM ask_threads WHERE id=$1', [thread]);
      });
      throw error;
    }
  };
}
