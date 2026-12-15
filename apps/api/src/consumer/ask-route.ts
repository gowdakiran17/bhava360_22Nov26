import { createHmac, randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import type { PhrasingPort } from '@bhava360/ai';
import type { Locale } from '@bhava360/i18n';
import { calendarDate, calendarWindow } from '@bhava360/core';
import { decodeAskMessage, encodeAskMessage, questionLocale } from './ask-history-content';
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

export async function askDailyUsage(db: Pick<PoolClient, 'query'>, userId: string, now = new Date()): Promise<AskDailyUsage> {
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
  { locale, approved, enabled, environment, pin, phrasingPort, requestSecret }: {
    locale: Locale;
    approved: ReadonlySet<string>;
    enabled: boolean;
    environment: string;
    pin: string | null;
    phrasingPort?: PhrasingPort;
    requestSecret: string;
  },
) {
  const question = text(body.question, 1000);
  if (body.save !== undefined && typeof body.save !== 'boolean') return invalid();
  const save = body.save !== false;
  const threadId = !save || body.threadId === undefined ? undefined : uuid(body.threadId);
  const requestId = body.requestId === undefined ? randomUUID() : uuid(body.requestId).toLowerCase();
  // Bind the replay key to the request without storing private question text.
  const reservation = createHmac('sha256', requestSecret)
    .update(JSON.stringify(['ask', session.user_id, profile.id, requestId, question, locale, pin, save, threadId]))
    .digest('hex').slice(0, 32);
  const now = new Date();
  askInstant(pin, environment, profile.timeZone, now);
  if (!enabled) return async () => ({
    ...await buildAsk(profile, question, locale, approved, false, environment, pin, now),
    threadId: null, answerId: null, remaining: null,
  });

  // The consumer transaction holds the user row lock, including across that user's sessions.
  // Reuse the message primary key so retries can be recognized across API processes.
  const existing = (await db.query<{ thread_id: string; saved: boolean; created_at: Date }>(
    `SELECT m.thread_id,m.body<>'' AS saved,m.created_at FROM ask_messages m JOIN ask_threads t ON t.id=m.thread_id
     WHERE m.id=$1 AND t.profile_id=$2 AND m.speaker='user'`, [reservation, profile.id],
  )).rows[0];
  if (!existing && threadId && !(await db.query(
    'SELECT id FROM ask_threads WHERE id=$1 AND profile_id=$2', [threadId, profile.id],
  )).rowCount) throw new ApiError(404, 'missing');

  const stamp = now.getTime();
  const daily = await askDailyUsage(db, session.user_id, now);
  if (!existing) {
    if (stamp >= nextSweep) {
      for (const [id, recent] of sessions)
        if (recent.every(time => time <= stamp - burstMs)) sessions.delete(id);
      nextSweep = stamp + 60_000;
    }
    const recent = (sessions.get(session.id) ?? []).filter(time => time > stamp - burstMs);
    if (daily.used >= daily.limit || recent.length >= burstLimit) throw new AskRateLimitError(daily);
    sessions.set(session.id, [...recent, stamp]);
  }

  const submittedAt = existing?.created_at ?? now;
  const thread = existing?.thread_id ?? threadId ?? (await db.query<{ id: string }>(
    'INSERT INTO ask_threads(profile_id) VALUES ($1) RETURNING id', [profile.id],
  )).rows[0].id;
  const context = threadId ? (await db.query<{ body: string }>(
    `SELECT body FROM ask_messages WHERE thread_id=$1 AND speaker='user' AND body<>''
     AND id<>$2 AND created_at<=$3 ORDER BY created_at DESC, id DESC LIMIT $4`,
    [thread, reservation, submittedAt, dailyLimit],
  )).rows.map(row => decodeAskMessage(row.body).body) : [];
  if (!existing) await db.query(
    "INSERT INTO ask_messages(id,thread_id,speaker,body,created_at) VALUES ($1,$2,'user',$3,$4)",
    [reservation, thread, save ? encodeAskMessage(question, questionLocale(question, locale)) : '', now],
  );

  // Engine work and the optional phrasing call happen after the reservation commits.
  return async () => {
    let reply: Awaited<ReturnType<typeof buildAsk>>;
    let answerId: string | null = null;
    try {
      reply = await buildAsk(
        profile, question, locale, approved, enabled, environment, pin, submittedAt,
        existing ? undefined : phrasingPort, context,
      );
      if (!existing && save && reply.feed?.text) {
        const answer = await pool.query<{ id: string }>(
          `INSERT INTO ask_messages(thread_id,speaker,body)
           SELECT t.id,'assistant',$2 FROM ask_threads t JOIN ask_messages m ON m.thread_id=t.id
           WHERE t.id=$1 AND m.id=$3 AND m.body<>'' FOR UPDATE OF m RETURNING id`,
          [thread, encodeAskMessage(reply.feed.text, locale), reservation],
        );
        answerId = answer.rows[0]?.id ?? null;
      }
    } catch (error) {
      if (!existing) await transaction(pool, async client => {
        await client.query('DELETE FROM ask_messages WHERE id=$1', [reservation]);
        if (!threadId) await client.query(`DELETE FROM ask_threads t WHERE id=$1
          AND NOT EXISTS (SELECT 1 FROM ask_messages m WHERE m.thread_id=t.id)`, [thread]);
      });
      throw error;
    }
    const usage = await askDailyUsage(pool, session.user_id);
    return { ...reply, threadId: save && (!existing || existing.saved) ? thread : null,
      answerId, remaining: Math.max(0, usage.limit - usage.used), daily: usage };
  };
}
