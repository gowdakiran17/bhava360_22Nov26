// Emits observations only. The independent Python process supplies expected values.
import { calendarWindow } from '../../packages/core/src';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createVedicTodayEngine,
  createVedicWeekEngine,
  createVedicMonthEngine,
  createVedicDashaWindowEngine,
} from '../../packages/engine-vedic/src';
import { createWesternHoroscopeEngine } from '../../packages/engine-western/src';
import { profiles, zones, dates } from './fixtures';
import calendar from './dates.json';
import { city } from './harness';

async function main() {
  const port = await createSwissEphemeris(),
    day = createVedicTodayEngine(port),
    week = createVedicWeekEngine(port),
    month = createVedicMonthEngine(port),
    western = createWesternHoroscopeEngine(port),
    dasha = createVedicDashaWindowEngine(port);
  const rows = zones.map((zone) => {
    const input = {
      ...profiles[0],
      timingCity: city(zone),
      viewerTimeZone: zone,
    };
    const days = dates.map((localDate) => {
      const daily = day.toneFacts({ ...input, localDate });
      const { items } = western.computeFacts({
        ...input,
        localDate,
        period: 'day',
      }).admin;
      return {
        localDate,
        segments: daily.facts.segments.map(
          ({ moonSign, moonStar, chandraHouse, tara, startUtc, endUtc }) => ({
            moonSign,
            moonStar,
            chandraHouse,
            tara,
            startUtc,
            endUtc,
          }),
        ),
        rise: daily.facts.convention.anchorUtc,
        set: daily.sunsetUtc,
        exacts: items.flatMap((item) =>
          item.occurrences.map((o) => ({
            key: [item.mover, item.target, item.aspect].join('/'),
            at: o.exactLocal,
          })),
        ),
      };
    });
    const localDate = calendar.events.mercuryStation;
    const stations = week
      .computeFacts({ ...input, localDate })
      .fastMovers.flatMap((m) =>
        m.events.filter((e) => e.kind.includes('station')),
      );
    const sankranti = month.computeFacts({ ...input, localDate }).sankranti;
    const windows = calendarWindow(calendar.events.antarRavi, 'month', zone);
    const boundaries = dasha
      .computeFacts({
        ...profiles[1],
        viewerTimeZone: zone,
        windowStartUtc: windows.startUtc,
        windowEndUtc: windows.endUtc,
      })
      .boundaries.filter((b) => b.level === 'antar');
    const november = western.computeFacts({
      ...input,
      localDate: '2026-11-01',
      period: 'month',
    }).admin;
    return {
      zone,
      days,
      stations,
      sankranti,
      boundaries,
      lunations: november.lunations,
      series: november.series,
    };
  });
  console.log(JSON.stringify(rows));
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
