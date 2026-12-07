import { resolveBirth } from '@bhava360/core';
import { isHomeArea } from '@bhava360/i18n';
import type { PoolClient } from 'pg';
import { buildHome, type HomeProfile } from '../consumer/home';
import { demand, string, type Input } from './security';

const taraNames = ['Janma', 'Sampat', 'Vipat', 'Kshema', 'Pratyari', 'Sadhana', 'Naidhana', 'Mitra', 'Parama Mitra'];

export async function inspectHome(db: PoolClient, profileId: string, body: Input) {
  const area = string(body.homeArea, 20);
  const date = string(body.date, 10);
  const time = string(body.time, 5);
  demand(isHomeArea(area));
  const { rows: [profile] } = await db.query<Omit<HomeProfile, 'birthInstantUtc'> & { birth_instant: Date }>(
    `SELECT p.id,p.display_name AS name,p.birth_instant,p.relation,p.time_precision AS "timePrecision",
       p.iana_zone AS "birthZone",l.latitude,l.longitude,l.iana_zone AS "timeZone",l.city
     FROM profiles p JOIN places l ON l.id=p.place_id WHERE p.id=$1 AND p.deleted_at IS NULL`,
    [profileId],
  );
  demand(profile, 404);
  const input = { ...profile, latitude: Number(profile.latitude), longitude: Number(profile.longitude),
    birthInstantUtc: profile.birth_instant.toISOString() };
  let instant: Date;
  try {
    instant = new Date(resolveBirth(date, time, input.timeZone));
  } catch {
    return demand(false);
  }
  let trace: string[] = [];
  const preview = await buildHome(input, 'today', 'en', new Set(), true, 'test', null, instant, undefined, {
    area, areas: [area], topics: [], trace(evidence) {
      trace = [
        'Area: ' + area,
        evidence.tara ? 'Tara: ' + evidence.tara + ' · ' + taraNames[(evidence.tara - 1) % 9] : 'Tara: withheld',
        'Chandra house: ' + (evidence.chandraHouse ?? 'withheld'),
        'Tithi class: ' + evidence.tithiClass,
        'Active rules: ' + (evidence.ruleIds.join(', ') || 'none'),
        'Practice rules: ' + (evidence.remedyRules.join(', ') || 'none'),
      ];
    },
  });
  return { headline: preview.feed?.lifeArea?.headline, trace };
}
