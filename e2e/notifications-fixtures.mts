import { resolveBirth } from '../packages/core/src';
import type { Locale } from '../packages/i18n/src';
import { buildChart } from '../apps/api/src/consumer/chart';
import { buildHome } from '../apps/api/src/consumer/home';
import { buildPlanner } from '../apps/api/src/consumer/planner';

const locale = process.argv[2] as Locale;
const timeZone = 'Asia/Kolkata';
const day = '2027-01-08';
const args = [locale, new Set<string>(), true, 'test', day] as const;
const asha = {
  id: 'asha', name: 'Asha', city: 'Bengaluru', timeZone, latitude: 12.9716, longitude: 77.5946,
  birthInstantUtc: resolveBirth('1999-01-20', '14:00', timeZone), timePrecision: 'known' as const,
};
const ravi = {
  id: 'ravi', name: 'Ravi', city: 'Mysuru', timeZone, latitude: 12.2958, longitude: 76.6394,
  birthInstantUtc: resolveBirth('1985-08-03', '14:10', timeZone), timePrecision: 'known' as const,
};
const [home, chart, planner, raviHome] = await Promise.all([
  buildHome(asha, 'today', locale, new Set<string>(), true, 'test', day),
  buildChart(asha, ...args),
  buildPlanner(asha, ...args),
  buildHome(ravi, 'today', locale, new Set<string>(), true, 'test', day),
]);
process.stdout.write(JSON.stringify({ home, chart, planner, raviHome }));
