import {
  birthEpoch,
  localDayBounds,
  startOfCivilDay,
  utcAtJulianDay,
  type EngineModule,
  type WesternEphemerisPort,
} from '@bhava360/core';
import { createWesternEngine, natalChart, type WesternInput } from './index';
import {
  method,
  transitReading,
  type Planet,
  type Point,
  type Aspect,
} from './method';
import { tropicalMotion } from './direction-window';
import { timedContacts } from './timed-contacts';
import { motionGrid } from './transit-solver';
import { createWesternReturnEngine } from './returns';

const periodDays = { day: 1, week: 7, month: 30 } as const;
export interface HoroscopeInput extends WesternInput {
  period: keyof typeof periodDays;
  localDate: string;
  viewerTimeZone: string;
}
interface Item {
  mover: Planet;
  target: Point;
  aspect: Aspect | 'return';
  family: string;
  dates: string[];
  readingId: string;
}
export function itemId(item: Omit<Item, 'dates'>) {
  return [item.readingId, item.mover, item.target, item.aspect].join('/');
}
function calculate(port: WesternEphemerisPort, input: HoroscopeInput) {
  const { period, localDate, viewerTimeZone } = input;
  if (!Object.hasOwn(periodDays, period))
    throw new RangeError('Unknown horoscope period');
  const anchor = startOfCivilDay(localDate, viewerTimeZone);
  const days = Array.from({ length: periodDays[period] }, (_, i) =>
    localDayBounds(anchor, viewerTimeZone, i),
  );
  const start = days[0].start,
    end = localDayBounds(anchor, viewerTimeZone, periodDays[period]).start;
  const kb = method(),
    natal = natalChart(port, input);
  const convention = {
    ...natal.convention,
    viewerTimeZone,
    windowStartUtc: utcAtJulianDay(start),
    windowEndUtc: utcAtJulianDay(end),
    defaults: {
      periodDays,
      dayMovers: 'moon-only',
      unknownTime: 'withhold',
      pointNames: kb.displayLabels.natal_point,
      monthTone: 'one-vote-per-contact',
    },
  };
  const groups = new Map<string, Item>();
  function collect(contact: Omit<Item, 'dates'>, exacts: string[]) {
    for (const utc of exacts) {
      const jd = birthEpoch(utc, 'UTC', 'known').jdUt;
      if (jd < start || jd >= end) continue;
      const day = days.find((d) => jd >= d.start && jd < d.end);
      if (!day) continue;
      const key = itemId(contact),
        item = groups.get(key) ?? { ...contact, dates: [] };
      item.dates.push(day.date);
      groups.set(key, item);
    }
  }
  const unknown = input.timePrecision === 'unknown';
  if (!unknown) {
    const targets: [Point, number][] = [];
    for (const point of [...kb.planets, 'asc', 'mc'] as Point[]) {
      const longitude = (
        point === 'asc' || point === 'mc'
          ? natal[point]
          : natal.positions[point]
      )?.longitude;
      if (longitude != null) targets.push([point, longitude]);
    }
    for (const mover of kb.periodMovers[period]) {
      if (!targets.length) break;
      const at = tropicalMotion(port, mover, natal.convention.ephemerisFlag);
      const grid = motionGrid(at, start, end, 0.25);
      for (const contact of timedContacts(
        mover,
        targets,
        kb.majors,
        kb.transitOrb.degrees,
        at,
        grid,
        start,
      )) {
        const { target, aspect } = contact;
        const { family, readingId } = transitReading(mover, target, aspect);
        if (!family) throw new Error('Missing KB major aspect family');
        collect(
          { mover, target, aspect, family, readingId },
          contact.passes.flatMap((p) => p.exact),
        );
      }
    }
    const birth = birthEpoch(
      input.birthInstantUtc,
      input.timeZone,
      'known',
    ).jdUt;
    if (period === 'week' && targets.length && end > birth) {
      const result = createWesternReturnEngine(port).computeFacts({
        ...input,
        windowStartUtc: utcAtJulianDay(Math.max(start, birth)),
        windowEndUtc: utcAtJulianDay(end),
      });
      for (const r of result.admin.returns)
        collect(
          {
            mover: r.body,
            target: r.body,
            aspect: 'return',
            family: 'return',
            readingId: 'western.return-readings.' + r.body + '-cycle',
          },
          [r.instantUtc],
        );
    }
  }
  const items = [...groups.values()];
  for (const item of items) item.dates.sort();
  items.sort(
    (a, b) =>
      a.dates[0].localeCompare(b.dates[0]) ||
      itemId(a).localeCompare(itemId(b)),
  );
  const withheld = unknown
    ? ('birth-time-not-known' as const)
    : !items.length
      ? ('no-eligible-contact' as const)
      : undefined;
  return {
    admin: {
      convention,
      period,
      localDate,
      items,
      ...(withheld ? { withheld } : {}),
    },
  };
}
export type HoroscopeResult = ReturnType<typeof calculate>;
export function createWesternHoroscopeEngine(port: WesternEphemerisPort) {
  return {
    id: 'western-horoscope',
    featureFlag: 'engine.western.horoscope',
    namespace: 'western',
    screens: ['today'],
    inputs: [
      ...createWesternEngine(port).inputs,
      'period',
      'localDate',
      'viewerTimeZone',
    ],
    factsSchema: {
      admin: 'Dated personal transit contacts and weekly returns',
    },
    computeFacts: (input: HoroscopeInput) => calculate(port, input),
  } satisfies EngineModule<HoroscopeInput, HoroscopeResult>;
}
