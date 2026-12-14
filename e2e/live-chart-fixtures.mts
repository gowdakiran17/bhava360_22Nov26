import { resolveBirth } from '../packages/core/src';
import type { Locale } from '../packages/i18n/src';
import { buildChart } from '../apps/api/src/consumer/chart';
import { buildChartAreas } from '../apps/api/src/consumer/chart-areas';
import { buildDasha } from '../apps/api/src/consumer/dasha';
import { buildTransits, type TransitView } from '../apps/api/src/consumer/transits';

const timeZone = 'Asia/Kolkata';
const locale = process.argv[2] as Locale;
const date = '2026-12-03';
const views = ['sky', 'sade-sati', 'saturn-ahead'] as const satisfies readonly TransitView[];
const args = [locale, new Set<string>(), true, 'test', date] as const;
const fixtures = [];
for (const [id, name, city, latitude, longitude, day, time] of [
  ['asha', 'Asha', 'Bengaluru', 12.9716, 77.5946, '1999-01-20', '14:00'],
  ['ravi', 'Ravi', 'Mysuru', 12.2958, 76.6394, '1985-08-03', '14:10'],
  ['dev', 'Dev', 'Chennai', 13.0827, 80.2707, '1995-01-05', '12:00'],
] as const) {
  const profile = { id, name, city, latitude, longitude, timeZone,
    birthInstantUtc: resolveBirth(day, time, timeZone), timePrecision: id === 'dev' ? 'unknown' as const : 'known' as const };
  const chart = await buildChart(profile, ...args);
  const areas = await buildChartAreas(profile, ...args);
  const dasha = await buildDasha(profile, ...args);
  const ashtottari = await buildDasha(profile, ...args, undefined, undefined, 'ashtottari');
  const narayana = await buildDasha(profile, ...args, undefined, undefined, 'narayana');
  const transits = [];
  for (const view of views) transits.push(await buildTransits(profile, view, ...args));
  fixtures.push({ chart, areas, dasha, ashtottari, narayana, transits });
}
process.stdout.write(JSON.stringify(fixtures));
