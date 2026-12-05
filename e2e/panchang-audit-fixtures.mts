import { buildFestivals } from '../apps/api/src/consumer/festivals';
import { buildHome } from '../apps/api/src/consumer/home';
import { buildPanchang } from '../apps/api/src/consumer/panchang';
import { buildPlanner } from '../apps/api/src/consumer/planner';

const language = process.argv[2];
const locale = language === 'hi' || language === 'kn' ? language : 'en';
const city = { en: 'Bengaluru', kn: 'ಬೆಂಗಳೂರು', hi: 'बेंगलुरु' }[locale];
const asha = {
  id: 'asha', name: 'Asha', city, timeZone: 'Asia/Kolkata',
  latitude: 12.9716, longitude: 77.5946, birthInstantUtc: '1999-01-20T08:30:00Z',
  timePrecision: 'known',
};
const now = new Date('2026-12-05T19:19:00Z');
const rules = new Set<string>();
const [home, panchang, sunday, planner, festivals] = await Promise.all([
  buildHome(asha, 'today', locale, rules, true, 'test', null, now),
  buildPanchang(asha, locale, rules, true, 'test', null, now, undefined, false),
  buildPanchang(asha, locale, rules, true, 'test', null, new Date('2026-12-06T01:00:00Z'), undefined, false),
  buildPlanner(asha, locale, rules, true, 'test', null, now),
  buildFestivals(asha, '2026-12', true, 'test', null, now),
]);
process.stdout.write(JSON.stringify({ home, panchang, sunday, planner, festivals }));
