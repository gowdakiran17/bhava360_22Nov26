import { buildAreaReport, reportKind } from '../apps/api/src/consumer/reports-areas';
import type { Locale } from '../packages/i18n/src';
import { buildReportsHub, buildYearAhead } from '../apps/api/src/consumer/reports';

const [, , id, language, report] = process.argv;
const civil = { timeZone: 'Asia/Kolkata', timePrecision: 'known' } as const;
const profile = id === 'asha'
  ? { id, name: 'Asha', city: 'Bengaluru', latitude: 12.9716, longitude: 77.5946, birthInstantUtc: '1999-01-20T08:30:00Z' }
  : { id, name: 'Ravi', city: 'Mysuru', latitude: 12.2958, longitude: 76.6394, birthInstantUtc: '1985-08-03T08:40:00Z' };
const options = {
  locale: language as Locale, approvedRules: new Set<string>(),
  enabled: true, numerologyEnabled: !report.endsWith('-off'), environment: 'test', pin: '2026-12-03',
};
const input = { ...profile, ...civil };
const data = report === 'year'
  ? await buildYearAhead(input, 2027, options)
  : (report === 'hub' || report === 'hub-off') ? await buildReportsHub(input, options)
    : report === 'areas' ? Object.fromEntries(await Promise.all(
        ['career', 'love-marriage', 'money', 'health'].map(async key => [key, await buildAreaReport(input, reportKind(key), options)]),
      ))
    : await buildAreaReport(input, reportKind(report === 'numerology-off' ? 'numerology' : report), options);
process.stdout.write(JSON.stringify(data));
