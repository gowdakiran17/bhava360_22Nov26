import { buildHome } from '../apps/api/src/consumer/home';
import { resolveBirth } from '../packages/core/src';
import type { Locale } from '../packages/i18n/src';

const locale = process.argv[2] as Locale;
const timeZone = 'Asia/Kolkata';
const asha = {
  id: 'asha', name: 'Asha', city: 'Bengaluru', timeZone, latitude: 12.9716, longitude: 77.5946,
  birthInstantUtc: resolveBirth('1999-01-20', '14:00', timeZone), timePrecision: 'known' as const,
};
const today = await buildHome(asha, 'today', locale, new Set(), true, 'test', '2027-01-08', new Date(), undefined, { areas: ['work'], topics: [], area: 'work' });
process.stdout.write(JSON.stringify(today));
