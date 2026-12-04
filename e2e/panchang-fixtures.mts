import type { Locale } from '../packages/i18n/src/index';
import { buildPanchang } from '../apps/api/src/consumer/panchang';

const locale = process.argv[2] as Locale;
const civil = { timeZone: 'Asia/Kolkata', timePrecision: 'known' } as const;
const date = '2026-12-03';
const profiles = [
  { id: 'asha', name: 'Asha', city: 'Bengaluru', latitude: 12.9716, longitude: 77.5946, birthInstantUtc: '1999-01-20T08:30:00Z' },
  { id: 'ravi', name: 'Ravi', city: 'Mysuru', latitude: 12.2958, longitude: 76.6394, birthInstantUtc: '1985-08-03T08:40:00Z' },
];
const data = await Promise.all(profiles.map(profile =>
  buildPanchang({ ...profile, ...civil }, locale, new Set(), true, 'test', date),
));
process.stdout.write(JSON.stringify(data));
