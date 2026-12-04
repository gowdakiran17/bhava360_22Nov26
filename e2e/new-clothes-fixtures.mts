import type { Locale } from '../packages/i18n/src/index';
import { buildNewClothes } from '../apps/api/src/consumer/new-clothes';

const locale = process.argv[2] as Locale;
const timeZone = 'Asia/Kolkata';
const cities = { en: ['Bengaluru', 'Mysuru'], kn: ['ಬೆಂಗಳೂರು', 'ಮೈಸೂರು'], hi: ['बेंगलुरु', 'मैसूर'] };
const profiles = [
  { id: 'asha', name: 'Asha', latitude: 12.97, longitude: 77.59, birthInstantUtc: '1999-01-20T08:30:00Z' },
  { id: 'ravi', name: 'Ravi', latitude: 12.30, longitude: 76.64, birthInstantUtc: '1985-08-03T08:40:00Z' },
];
const data = await Promise.all(profiles.map((profile, index) => buildNewClothes(
  { ...profile, city: cities[locale][index], timeZone, timePrecision: 'known' },
  locale, new Set(), true, 'test', '2026-12-03',
)));
process.stdout.write(JSON.stringify(data));
