import {
  birthEpoch,
  calendarWindow,
  localScheduleTime,
  utcAtJulianDay,
  type EngineModule,
  type WesternEphemerisPort,
} from '@bhava360/core';
import {
  createWesternEngine,
  natalForContacts,
  type WesternInput,
} from './index';
import {
  houseOf,
  signs,
  method,
  transitReading,
  type Planet,
  type Point,
  type Aspect,
} from './method';
import { tropicalMotion } from './direction-window';
import { timedContacts, type TimedContact } from './timed-contacts';
import { motionGrid, signed } from './transit-solver';
import { createWesternReturnEngine } from './returns';

import { monthDefaults, monthFacts } from './horoscope-month';

import { selectHoroscope, selectionDefaults } from './horoscope-selection';

export interface HoroscopeInput extends WesternInput {
  returnLocation?: { latitude: number; longitude: number };
  period: 'day' | 'week' | 'month';
  localDate: string;
  viewerTimeZone: string;
}
interface Span {
  startUtc: string;
  endUtc: string;
}
interface Key {
  mover: Planet;
  target: Point;
  aspect: Aspect | 'return' | 'station';
  readingId: string;
}
export interface Item extends Key {
  family: string;
  kind: 'contact' | 'return' | 'station';
  dates: string[];
  exactLocal?: string[];
  moonHouse?: number | null;
  areas: string[];
  occurrences: {
    exactLocal: string;
    moonHouse: number | null;
    areas: string[];
  }[];
  approximate?: true;
  orb?: number;
  windows?: Span[];
}
type Chapter = Pick<Key, 'mover' | 'target'> &
  Span & { aspect: Aspect; approximate?: true; orb?: number };
export function itemId(item: Key) {
  return [item.readingId, item.mover, item.target, item.aspect].join('/');
}
const jd = (utc: string) => birthEpoch(utc, 'UTC', 'known').jdUt;
function calculate(port: WesternEphemerisPort, input: HoroscopeInput) {
  const { period, localDate, viewerTimeZone } = input;
  const kb = method();
  if (!Object.hasOwn(kb.periodMovers, period))
    throw new RangeError('Unknown horoscope period');
  const window = calendarWindow(localDate, period, viewerTimeZone);
  const start = jd(window.startUtc),
    end = jd(window.endUtc);
  const hourInterval = input.timePrecision === '±1 h';
  const approximate = hourInterval || input.timePrecision === 'unknown';
  const { chart: natal, noon } = natalForContacts(port, input, hourInterval);
  const fast = [...kb.periodMovers.day, ...kb.periodMovers.week];
  const stationOrb = 1;
  const convention = {
    ...natal.convention,
    viewerTimeZone,
    windowStartUtc: window.startUtc,
    windowEndUtc: window.endUtc,
    defaults: {
      ...selectionDefaults,
      ...(period === 'month' ? monthDefaults : {}),
      weekStart: 'monday',
      stationOrbDegrees: stationOrb,
      unknownTransitingMoon: 'withhold',
      chapter: 'slow-in-orb-overlap',
      pointNames: kb.displayLabels.natal_point,
    },
  };
  const targets: [Point, number, number?][] = [...noon].map(([point, v]) => [
    point,
    v.longitude,
    v.arc,
  ]);
  if (!approximate)
    for (const point of [...kb.planets, 'asc', 'mc'] as Point[]) {
      const lon = (
        point === 'asc' || point === 'mc'
          ? natal[point]
          : natal.positions[point]
      )?.longitude;
      if (lon != null) targets.push([point, lon]);
    }
  const groups = new Map<string, Item>(),
    chapter: Chapter[] = [];
  const motion = new Map(
    kb.planets.map((body) => [
      body,
      tropicalMotion(port, body, natal.convention.ephemerisFlag),
    ]),
  );
  function collect(
    key: Key,
    family: string,
    when: string,
    span?: Span,
    orb?: number,
  ) {
    const at = jd(when);
    if (at < start || at >= end) return;
    const local = localScheduleTime(when, viewerTimeZone);
    const kind =
      key.aspect === 'station' || key.aspect === 'return'
        ? key.aspect
        : 'contact';
    const id = itemId(key);
    let item = groups.get(id);
    if (!item) {
      item = {
        ...key,
        family,
        kind,
        dates: [],
        areas: [],
        occurrences: [],
      };
      groups.set(id, item);
    }
    const natalHouse = (body: Planet) =>
      natal.cusps
        ? houseOf(natal.cusps, motion.get(body)!(at).longitude)
        : null;
    const house = natalHouse(key.mover);
    const areas = house
      ? kb.areas.house_areas[house]
      : kb.areas.planet_fallback[key.mover];
    item.areas = [...new Set([...item.areas, ...areas])];
    item.dates.push(local.slice(0, 10));
    if (span) {
      item.approximate = true;
      item.orb = orb;
      (item.windows ??= []).push(span);
    } else {
      const moonHouse = key.mover === 'moon' ? house : natalHouse('moon');
      (item.exactLocal ??= []).push(local);
      item.occurrences.push({ exactLocal: local, moonHouse, areas });
      item.moonHouse =
        item.occurrences.length === 1
          ? moonHouse
          : item.moonHouse === moonHouse
            ? moonHouse
            : null;
    }
  }
  function overlap(pass: TimedContact['passes'][number]): Span | null {
    const startUtc = pass.enter ?? window.startUtc,
      endUtc = pass.leave ?? window.endUtc;
    return jd(startUtc) < end && jd(endUtc) >= start
      ? { startUtc, endUtc }
      : null;
  }
  const monthContacts: TimedContact[] = [];
  const movers =
    period === 'day'
      ? [...fast, ...kb.periodMovers.month]
      : period === 'month'
        ? [...kb.periodMovers.week, ...kb.periodMovers.month]
        : kb.periodMovers[period];
  for (const mover of movers) {
    if (!targets.length || (approximate && mover === 'moon')) continue;
    const at = motion.get(mover)!;
    const grid = motionGrid(at, start, end, 0.25);
    const background =
      period === 'day' && kb.periodMovers.month.includes(mover);
    for (const c of timedContacts(
      mover,
      targets,
      kb.majors,
      kb.transitOrb.degrees,
      at,
      grid,
      start,
      hourInterval ? 'whole-interval' : 'possible',
    )) {
      if (period === 'month' && kb.periodMovers.month.includes(mover)) {
        monthContacts.push(c);
        continue;
      }
      const { target, aspect } = c;
      const { family, readingId } = transitReading(mover, target, aspect);
      if (!family) throw new Error('Missing KB major aspect family');
      for (const pass of c.passes) {
        const span = overlap(pass);
        if (!span) continue;
        if (background) {
          chapter.push({
            mover,
            target,
            aspect,
            ...span,
            ...(approximate ? { approximate: true as const, orb: c.orb } : {}),
          });
        } else if (approximate) {
          collect(
            { mover, target, aspect, readingId },
            family,
            span.startUtc,
            span,
            c.orb,
          );
        } else {
          for (const utc of pass.exact)
            collect({ mover, target, aspect, readingId }, family, utc);
        }
        if (
          period === 'week' &&
          ['mercury', 'venus', 'mars'].includes(mover) &&
          aspect === 'conjunction' &&
          target !== 'asc' &&
          target !== 'mc'
        ) {
          const targetLon = targets.find(([p]) => p === target)![1];
          for (const utc of pass.stations) {
            const t = jd(utc);
            if (
              t >= end ||
              Math.abs(signed(at(t).longitude - targetLon)) > stationOrb
            )
              continue;
            collect(
              { mover, target, aspect: 'station', readingId: '' },
              'station',
              approximate ? span.startUtc : utc,
              approximate ? span : undefined,
              c.orb,
            );
          }
        }
      }
    }
  }
  const birth = jd(input.birthInstantUtc);
  if (!approximate && period === 'week' && targets.length && end > birth) {
    const returns = createWesternReturnEngine(port).computeFacts({
      ...input,
      windowStartUtc: utcAtJulianDay(Math.max(start, birth)),
      windowEndUtc: window.endUtc,
    });
    for (const r of returns.admin.returns)
      collect(
        {
          mover: r.body,
          target: r.body,
          aspect: 'return',
          readingId: 'western.return-readings.' + r.body + '-cycle',
        },
        'return',
        r.instantUtc,
      );
  }
  const items = [...groups.values()];
  for (const item of items) item.dates.sort();
  items.sort(
    (a, b) =>
      a.dates[0].localeCompare(b.dates[0]) ||
      itemId(a).localeCompare(itemId(b)),
  );
  const month =
    period === 'month'
      ? monthFacts(port, input, natal, targets, window, monthContacts)
      : undefined;
  const chartRuler = natal.asc
    ? kb.traditional.domicile[signs.indexOf(natal.asc.sign)]
    : null;
  const selection = selectHoroscope(
    items,
    month,
    period,
    chartRuler,
    viewerTimeZone,
  );
  return {
    admin: {
      convention,
      period,
      localDate,
      window,
      items,
      chapter,
      ...month,
      chartRuler,
      ...selection,
      ...(items.length ? {} : { withheld: 'no-eligible-contact' as const }),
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
      'returnLocation',
    ],
    factsSchema: {
      admin:
        'Calendar windows, dated or approximate contacts, stations, returns and daily background transits',
    },
    computeFacts: (input: HoroscopeInput) => calculate(port, input),
  } satisfies EngineModule<HoroscopeInput, HoroscopeResult>;
}
