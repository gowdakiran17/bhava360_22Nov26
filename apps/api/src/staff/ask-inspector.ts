import { resolveBirth } from '@bhava360/core';
import type { PoolClient } from 'pg';
import { buildAsk } from '../consumer/ask';
import type { HomeProfile } from '../consumer/home';
import { demand, string, type Input } from './security';

export async function inspectAsk(db: PoolClient, profileId: string, body: Input) {
  const question = string(body.askQuestion, 1000);
  const date = string(body.date, 10);
  const locale = body.locale ?? 'en';
  demand(locale === 'en' || locale === 'kn' || locale === 'hi');
  demand(/^\d{4}-\d{2}-\d{2}$/.test(date));
  const { rows: [profile] } = await db.query<Omit<HomeProfile, 'birthInstantUtc'> & { birth_instant: Date }>(
    `SELECT p.id,p.display_name AS name,p.birth_instant,p.time_precision AS "timePrecision",
      l.latitude,l.longitude,l.iana_zone AS "timeZone",l.city
      FROM profiles p JOIN places l ON l.id=p.place_id WHERE p.id=$1`,
    [profileId],
  );
  demand(profile, 404);
  let now: Date;
  try {
    now = new Date(resolveBirth(date, '12:00', profile.timeZone));
  } catch {
    return demand(false);
  }
  const approved = await db.query<{ rule_key: string }>("SELECT rule_key FROM rule_catalogue WHERE state='approved'");
  const input = { ...profile, latitude: Number(profile.latitude), longitude: Number(profile.longitude),
    birthInstantUtc: profile.birth_instant.toISOString() };
  let ruleChains: readonly string[] = [];
  const reply = await buildAsk(input, question, locale, new Set(approved.rows.map(row => row.rule_key)),
    true, 'production', null, now, undefined, [], rules => { ruleChains = rules; });
  return { ask_preview: reply.feed, staff_evidence: { rule_chains: ruleChains } };
}
