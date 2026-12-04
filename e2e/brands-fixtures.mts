import type { Locale } from '../packages/i18n/src';
import { buildBrands } from '../apps/api/src/consumer/brands';

const profiles = [
  { id: 'asha', name: 'Asha', city: 'Bengaluru', latitude: 12.9716, longitude: 77.5946, birthInstantUtc: '1999-01-20T08:30:00Z' },
  { id: 'meera', name: 'Meera', city: 'Delhi', latitude: 28.6139, longitude: 77.209, birthInstantUtc: '2001-12-21T17:00:00Z' },
].map(profile => ({ ...profile, timeZone: 'Asia/Kolkata', timePrecision: 'known' as const }));
const locale = process.argv[2] as Locale;
const date = '2026-12-03';

const data = await Promise.all(profiles.map(async profile => ({
  cars: await buildBrands(profile, 'cars', locale, new Set(), true, 'test', date),
  mobiles: await buildBrands(profile, 'mobiles', locale, new Set(), true, 'test', date),
})));
process.stdout.write(JSON.stringify(data));
