import type { Locale } from '../packages/i18n/src';
import { buildFestivals } from '../apps/api/src/consumer/festivals';
import { buildDates } from '../apps/api/src/consumer/dates';

const locale = process.argv[2] as Locale;
const civil = { timeZone: 'Asia/Kolkata', timePrecision: 'known' } as const;
const date = '2026-12-03';
const profiles = [
  { id: 'asha', name: 'Asha', city: 'Bengaluru', latitude: 12.9716, longitude: 77.5946, birthInstantUtc: '1999-01-20T08:30:00Z' },
  { id: 'ravi', name: 'Ravi', city: 'Mysuru', latitude: 12.2958, longitude: 76.6394, birthInstantUtc: '1985-08-03T08:40:00Z' },
];
const data = await Promise.all(profiles.map(async person => {
  const profile = { ...person, ...civil };
  const settings = [locale, new Set<string>(), true, 'test', date] as const;
  const request = { from: '2027-01-15', to: '2027-01-21', activity: 'griha-pravesha' };
  return {
    festival: await buildFestivals(profile, '2026-12', true, 'test', date),
    dates: await buildDates(profile, request, ...settings),
    joint: await buildDates(profile, { ...request, partner: { ...profiles.find(p => p.id !== profile.id)!, ...civil } }, ...settings),
    food: await buildDates(profile, { ...request, activity: 'first-food' }, ...settings),
  };
}));
process.stdout.write(JSON.stringify(data));
