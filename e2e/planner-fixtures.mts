import { resolveBirth } from '../packages/core/src';
import { buildHome } from '../apps/api/src/consumer/home';
import { buildDates } from '../apps/api/src/consumer/dates';
import type { Locale } from '../packages/i18n/src';
import { buildPlanner, buildPlannerDates, type PlannerDatesDTO } from '../apps/api/src/consumer/planner';

const zone = 'Asia/Kolkata';
const asha = {
  id: 'asha',
  name: 'Asha',
  city: 'Bengaluru',
  latitude: 12.9716,
  longitude: 77.5946,
  timeZone: zone,
  birthInstantUtc: resolveBirth('1999-01-20', '14:00', zone),
  timePrecision: 'known' as const,
};
const ravi = {
  id: 'ravi',
  name: 'Ravi',
  city: 'Mysuru',
  latitude: 12.2958,
  longitude: 76.6394,
  timeZone: zone,
  birthInstantUtc: resolveBirth('1985-08-03', '14:10', zone),
  timePrecision: 'known' as const,
};
const approved = new Set<string>();
const locale = process.argv[2] as Locale;
const profiles = process.argv.includes('--both') ? [asha, ravi] : [asha];
const audit = process.argv.includes('--audit');
const date = audit ? '2026-12-06' : '2026-12-03';
const data = await Promise.all(profiles.map(async profile => {
  const args = [locale, approved, true, 'test', date] as const;
  const planner = await buildPlanner(profile, ...args);
  const batches: Record<string, PlannerDatesDTO> = {};
  let from: string | null = planner.localDate;
  let count = 0;
  while (from && count < 3) {
    const batch = await buildPlannerDates(profile, 'plannerVehicle', from, ...args);
    batches[from] = batch;
    count += batch.picks.length;
    from = batch.next;
  }
  if (from && !audit) batches[from] = { profileId: profile.id, localDate: date, picks: [], care: [], next: null };
  const details = audit ? Object.fromEntries(await Promise.all(['2026-12-01', '2026-12-09', '2026-12-31'].map(async day =>
    [day, await buildPlanner(profile, ...args, undefined, undefined, { day })] as const))) : {};
  const months = audit ? Object.fromEntries(await Promise.all(['2026-11', '2027-01'].map(async month =>
    [month, await buildPlanner(profile, ...args, undefined, undefined, { month })] as const))) : {};
  const travel = audit ? await buildPlannerDates(profile, 'plannerTravel', null, ...args) : undefined;
  const home = audit ? await buildHome(profile, 'today', locale, approved, true, 'test', '2026-12-07') : undefined;
  const results = audit ? await buildDates(profile, {
    from: '2026-12-07', to: '2026-12-08', activity: 'griha-pravesha',
  }, ...args) : undefined;
  return { planner, batches, details, months, travel, home, results };

}));
process.stdout.write(JSON.stringify(data));
