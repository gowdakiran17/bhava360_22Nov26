import { resolveBirth } from '../packages/core/src';
import type { Locale } from '../packages/i18n/src';
import { buildPlanner } from '../apps/api/src/consumer/planner';

const zone = 'Asia/Kolkata';
const asha = {
  id: 'asha',
  name: 'Asha',
  city: 'Bengaluru',
  latitude: 12.9716,
  longitude: 77.5946,
  timeZone: zone,
  birthInstantUtc: resolveBirth('1999-01-20', '14:00', zone),
  timePrecision: 'known' as const,
};
const ravi = {
  id: 'ravi',
  name: 'Ravi',
  city: 'Mysuru',
  latitude: 12.2958,
  longitude: 76.6394,
  timeZone: zone,
  birthInstantUtc: resolveBirth('1985-08-03', '14:10', zone),
  timePrecision: 'known' as const,
};
const approved = new Set([
  'vedic.muhurta.vehicle-purchase',
  'vedic.muhurta.window-supportive',
  'vedic.muhurta.window-steady',
]);
const locale = process.argv[2] as Locale;
const profiles = process.argv.includes('--both') ? [asha, ravi] : [asha];
const data = await Promise.all(
  profiles.map((profile) =>
    buildPlanner(profile, locale, approved, true, 'test', '2026-12-03'),
  ),
);
process.stdout.write(JSON.stringify(data));
