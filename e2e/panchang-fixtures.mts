import type { Locale } from '../packages/i18n/src/index';
import { buildPanchangPlus } from '../apps/api/src/consumer/panchang-plus';
import { buildEclipses } from '../apps/api/src/consumer/eclipses';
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
if (process.argv[3] === 'plus') {
  const profile = { ...profiles[0], ...civil };
  const now = new Date(data[0].instantUtc);
  const approved = new Set(['vedic.muhurta.travel', 'vedic.muhurta.window-supportive', 'vedic.muhurta.window-steady']);
  const travel = [];
  let next: string | null = null;
  do {
    const result = await buildPanchangPlus(profile, 'travel', locale, approved, true, 'test', date, now, next);
    travel.push(result);
    next = result.feed?.view === 'travel' ? result.feed.next : null;
  } while (next);
  const yogas = await buildPanchangPlus(profile, 'yogas', locale, approved, true, 'test', date, now);
  const eclipses = await buildEclipses(profile, true, 'test', date, now);
  process.stdout.write(JSON.stringify({ day: data[0], travel, yogas, eclipses }));
} else {
  process.stdout.write(JSON.stringify(data));
}
