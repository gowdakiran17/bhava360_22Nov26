import type { Locale } from '../packages/i18n/src';
import { buildReportsHub, buildYearAhead } from '../apps/api/src/consumer/reports';

const [, , id, language, report] = process.argv;
const civil = { timeZone: 'Asia/Kolkata', timePrecision: 'known' } as const;
const profile = id === 'asha'
  ? { id, name: 'Asha', city: 'Bengaluru', latitude: 12.9716, longitude: 77.5946, birthInstantUtc: '1999-01-20T08:30:00Z' }
  : { id, name: 'Ravi', city: 'Mysuru', latitude: 12.2958, longitude: 76.6394, birthInstantUtc: '1985-08-03T08:40:00Z' };
const options = {
  locale: language as Locale, approvedRules: new Set<string>(),
  enabled: true, environment: 'test', pin: '2026-12-03',
};
const input = { ...profile, ...civil };
const data = report === 'year'
  ? await buildYearAhead(input, 2027, options)
  : await buildReportsHub(input, options);
process.stdout.write(JSON.stringify(data));
