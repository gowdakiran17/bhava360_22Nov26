import { resolveBirth } from '../packages/core/src';
import type { Locale } from '../packages/i18n/src';
import { buildHome } from '../apps/api/src/consumer/home';
import { buildChart } from '../apps/api/src/consumer/chart';
import { buildDasha } from '../apps/api/src/consumer/dasha';
import { buildPlanner, buildPlannerDates } from '../apps/api/src/consumer/planner';
import { buildDates } from '../apps/api/src/consumer/dates';
import { buildAsk } from '../apps/api/src/consumer/ask';

const locale = process.argv[2] as Locale;
const timeZone = 'Asia/Kolkata';
const date = '2026-12-06';
const profile = {
  id: 'asha', name: 'Asha', city: 'Bengaluru', latitude: 12.9716, longitude: 77.5946,
  birthInstantUtc: resolveBirth('1999-01-20', '14:00', timeZone),
  timePrecision: 'known' as const, timeZone,
};
const args = [locale, new Set<string>(), true, 'test', date] as const;
const payload = locale === 'en' ? {
  today: await buildHome(profile, 'today', ...args),
  week: await buildHome(profile, 'week', ...args),
  planner: await buildPlanner(profile, ...args),
  picks: Object.fromEntries(await Promise.all(
    ['plannerVehicle', 'plannerTravel', 'plannerProperty', 'plannerWork', 'plannerCeremony'].map(async activity =>
      [activity, await buildPlannerDates(profile, activity, date, ...args)] as const),
  )),
  dates: await buildDates(profile, { activity: 'vehicle-purchase', from: date, to: '2026-12-12' }, ...args),
  ask: await buildAsk(profile, 'Is 14 Dec good to buy a car?', ...args),
} : {
  chart: await buildChart(profile, ...args),
  dasha: await buildDasha(profile, ...args),
};
process.stdout.write(JSON.stringify(payload));
