import { pathToFileURL } from 'node:url';
import { resolveBirth } from '../packages/core/src';
import type { Locale } from '../packages/i18n/src';
import { buildChartDetails } from '../apps/api/src/consumer/chart-details';
import type { HomeProfile } from '../apps/api/src/consumer/home';

const timeZone = 'Asia/Kolkata';
const births = [
  ['asha', 'Asha', 'Bengaluru', 12.9716, 77.5946, '1999-01-20', '14:00'],
  ['ravi', 'Ravi', 'Mysuru', 12.2958, 76.6394, '1985-08-03', '14:10'],
  ['dev', 'Dev', 'Chennai', 13.0827, 80.2707, '1995-01-05', '12:00'],
] as const;
export const detailsProfiles: HomeProfile[] = births.map(([id, name, city, latitude, longitude, day, time]) => ({
  id, name, city, latitude, longitude, birthInstantUtc: resolveBirth(day, time, timeZone), timeZone,
  timePrecision: id === 'dev' ? 'unknown' : 'known',
}));

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const locale = process.argv[2] as Locale;
  const fixtures = await Promise.all(detailsProfiles.map(profile =>
    buildChartDetails(profile, locale, new Set(), true, 'test', '2026-12-06')));
  process.stdout.write(JSON.stringify(fixtures));
}
