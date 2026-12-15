import { buildDasha } from '../apps/api/src/consumer/dasha';
import { resolveBirth } from '../packages/core/src';

const date = '2010-12-03';
const timeZone = 'Asia/Kolkata';
const fixtures = [
  { id: 'asha', name: 'Asha', city: 'Bengaluru', latitude: 12.9716, longitude: 77.5946,
    birthInstantUtc: resolveBirth('1999-01-20', '14:00', timeZone), timeZone, timePrecision: 'known' },
  { id: 'dev', name: 'Dev', city: 'Chennai', latitude: 13.0827, longitude: 80.2707,
    birthInstantUtc: resolveBirth('1995-01-05', '12:00', timeZone), timeZone, timePrecision: 'unknown' },
] as const;

const data = await Promise.all(fixtures.map(async profile => Object.fromEntries(
  await Promise.all(['vimshottari', 'yogini', 'chara', 'ashtottari', 'narayana'].map(async system => [
    system, await buildDasha(profile, 'en', new Set(), true, 'test', date, undefined, undefined, system),
  ] as const)),
)));
console.log(JSON.stringify(data));
