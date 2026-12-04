import type { Locale } from '../packages/i18n/src';
import { buildBabyNames } from '../apps/api/src/consumer/baby-names';

const locale = process.argv[2] as Locale;
const environment = process.argv[3] ?? 'test';
const profiles = [
  {
    id: 'kabir',
    name: 'Kabir',
    city: 'Bengaluru',
    latitude: 12.9716,
    longitude: 77.5946,
    birthInstantUtc: '2026-01-07T19:50:00Z',
  },
  {
    id: 'dev',
    name: 'Dev',
    city: 'Chennai',
    latitude: 13.0827,
    longitude: 80.2707,
    birthInstantUtc: '2026-04-03T02:40:00Z',
  },
];
const data = await Promise.all(
  profiles.map((profile) =>
    buildBabyNames(
      { ...profile, timeZone: 'Asia/Kolkata', timePrecision: 'known' },
      locale,
      new Set(),
      true,
      environment,
      null,
    ),
  ),
);
process.stdout.write(JSON.stringify(data));
