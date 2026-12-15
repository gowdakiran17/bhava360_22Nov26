import type { PoolClient } from 'pg';
import type { Locale } from '@bhava360/i18n';
import { decodeAskMessage } from './ask-history-content';
import { calendarDate } from '@bhava360/core';
import { askDailyUsage, type AskDailyUsage } from './ask-route';
import { askInstant } from './ask';
import { askIntent } from './ask-question';
import { otherAskDates } from './ask-timing';
import { ApiError, invalid, locale, text, uuid, type Body } from './common';
import type { HomeProfile } from './home';

const json = (value: unknown) => Response.json(value, { headers: { 'cache-control': 'no-store' } });

type Session = { user_id: string; active_profile_id: string | null; locale: string };
type HistoryQuestion = { threadId: string; id: string; body: string; createdAt: string; locale?: Locale };
type HistoryMessage = Omit<HistoryQuestion, 'threadId'> & { speaker: 'user' | 'assistant' };
export type AskHistory = { profileId: string; questions: HistoryQuestion[]; daily?: AskDailyUsage };
export type AskHistoryThread = { profileId: string; messages: HistoryMessage[] };

export async function askExtras(
  db: PoolClient, session: Session, req: Request, url: URL, route: string, body: Body, environment: string,
) {
  const { active_profile_id: profileId, user_id: userId } = session;
  const profile = (await db.query<Omit<HomeProfile, 'birthInstantUtc'> & { birth_instant: Date }>(
    `SELECT p.id,p.display_name AS name,p.birth_instant,p.time_precision AS "timePrecision",
      l.latitude,l.longitude,l.iana_zone AS "timeZone",l.city
      FROM profiles p JOIN places l ON l.id=p.place_id
      WHERE p.id=$1 AND p.user_id=$2 AND p.deleted_at IS NULL`,
    [profileId, userId],
  )).rows[0];
  if (!profile) throw new ApiError(409, 'addProfile');

  if (route === 'ask/other-dates' && req.method === 'POST') {
    const lang = locale(url.searchParams.get('lang') || session.locale);
    const intent = askIntent(text(body.question, 1000), lang);
    const offset = body.offset ?? 1;
    if (offset !== 1 && offset !== 3 && offset !== 5 && offset !== 7) return invalid();
    const flag = await db.query(
      "SELECT value FROM feature_flags WHERE key='module.vedic' AND environment=$1",
      [environment === 'test' ? 'development' : environment],
    );
    if (flag.rows[0]?.value !== true) return json({ profileId, otherDates: [] });
    const { rows } = await db.query<{ rule_key: string }>("SELECT rule_key FROM rule_catalogue WHERE state='approved'");
    const approved = new Set(rows.map(row => row.rule_key));
    const instantUtc = askInstant(url.searchParams.get('date'), environment, profile.timeZone, new Date());
    const date = calendarDate({ instantUtc, timeZone: profile.timeZone });
    const input = { ...profile, latitude: Number(profile.latitude), longitude: Number(profile.longitude),
      birthInstantUtc: profile.birth_instant.toISOString() };
    if (body.baseDate !== undefined && body.baseDate !== date) return invalid();
    // Two days at a time keep cold elections off the critical path and bound CPU per request.
    return async () => json({
      profileId,
      baseDate: date,
      otherDates: await otherAskDates(input, date, intent, lang, approved, environment, offset, Math.min(offset + 1, 7)),
      nextOffset: offset < 7 && profile.timePrecision !== 'unknown' && !intent.boundary ? offset + 2 : null,
    });
  }

  if (route === 'ask/history' && req.method === 'DELETE') {
    if (uuid(url.searchParams.get('profile')) !== profileId) throw new ApiError(404, 'missing');
    // Empty user rows preserve today's usage while the saved content is erased.
    const { resetAt } = await askDailyUsage(db, userId);
    const start = new Date(Date.parse(resetAt) - 86_400_000);
    await db.query(`UPDATE ask_messages m SET body='' FROM ask_threads t
      WHERE m.thread_id=t.id AND t.profile_id=$1 AND m.speaker='user' AND m.created_at >= $2`, [profileId, start]);
    await db.query(`DELETE FROM ask_messages m USING ask_threads t
      WHERE m.thread_id=t.id AND t.profile_id=$1 AND (m.speaker<>'user' OR m.created_at < $2)`, [profileId, start]);
    await db.query(`DELETE FROM ask_threads t WHERE profile_id=$1
      AND NOT EXISTS (SELECT 1 FROM ask_messages m WHERE m.thread_id=t.id)`, [profileId]);
    return json({ profileId });
  }

  if (route === 'ask/history' && req.method === 'GET') {
    const thread = url.searchParams.get('thread');
    if (thread !== null) {
      const id = uuid(thread);
      if (!(await db.query(`SELECT id FROM ask_threads t WHERE id=$1 AND profile_id=$2 AND EXISTS (SELECT 1 FROM ask_messages m WHERE m.thread_id=t.id AND m.speaker='user' AND m.body<>'')`, [id, profileId])).rowCount)
        throw new ApiError(404, 'missing');
      const { rows } = await db.query<HistoryMessage>(
        `SELECT id,speaker,body,created_at AS "createdAt" FROM ask_messages
          WHERE thread_id=$1 AND body<>'' ORDER BY created_at,id`,
        [id],
      );
      return json({ profileId, messages: rows.map(row => ({ ...row, ...decodeAskMessage(row.body) })) });
    }
    const { rows } = await db.query<HistoryQuestion>(
      `SELECT t.id AS "threadId", m.id,m.body,m.created_at AS "createdAt"
        FROM ask_threads t JOIN ask_messages m ON m.thread_id=t.id
        WHERE t.profile_id=$1 AND m.speaker='user' AND m.body<>'' ORDER BY m.created_at DESC,m.id DESC LIMIT 20`,
      [profileId],
    );
    const questions = rows.map(row => ({ ...row, ...decodeAskMessage(row.body) }));
    if (url.searchParams.get('usage') !== '1') return json({ profileId, questions });
    return json({ profileId, questions, daily: await askDailyUsage(db, userId) });
  }

  if (route === 'feedback' && req.method === 'POST') {
    const thread = uuid(body.threadId);
    const answer = uuid(body.answerId);
    const category = body.category;
    if (category !== 'ask-useful' && category !== 'ask-not-useful') return invalid();
    if (!(await db.query(
      `SELECT m.id FROM ask_messages m JOIN ask_threads t ON t.id=m.thread_id
        WHERE m.id=$1 AND t.id=$2 AND t.profile_id=$3 AND m.speaker='assistant'`,
      [answer, thread, profileId],
    )).rowCount) throw new ApiError(404, 'missing');
    // The assistant message ID also keys the feedback row. The first vote wins.
    if ((await db.query('SELECT id FROM feedback WHERE id=$1 AND user_id=$2', [answer, userId])).rowCount)
      return json({ recorded: true });
    const { rows } = await db.query<{ used: number }>(
      `SELECT count(*)::int AS used FROM feedback WHERE user_id=$1
        AND category IN ('ask-useful','ask-not-useful') AND created_at > now() - interval '1 minute'`,
      [userId],
    );
    if (rows[0].used >= 10) throw new ApiError(429, 'askLimit');
    await db.query(
      'INSERT INTO feedback(id,user_id,category,body) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO NOTHING',
      [answer, userId, category, thread],
    );
    return json({ recorded: true });
  }

  throw new ApiError(404, 'missing');
}
