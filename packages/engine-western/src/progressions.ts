import {
  birthEpoch,
  utcAtJulianDay,
  type EngineModule,
  type WesternEphemerisPort,
} from '@bhava360/core';
import { createWesternEngine, natalChart, natalInterval } from './index';
import {
  houseOf,
  method,
  personalPlanets,
  signs,
  wrap,
  type Planet,
} from './method';
import {
  bisect,
  motionGrid,
  signed,
  toleranceDays,
  type Motion,
} from './transit-solver';
import type { TransitInput } from './transits';
import { timedContacts, type TimedContact } from './timed-contacts';

export function secondaryEpoch(life: number, birth: number, daysPerYear: number) {
  return birth + (life - birth) / daysPerYear;
}

const gridDays = 5;
const phaseIndex = (angle: number) => Math.floor(wrap(angle) / 45);

function phaseChanges(at: (t: number) => Motion, start: number, end: number) {
  const grid = motionGrid(at, start, end, gridDays);
  const changes: { instantUtc: string; index: number }[] = [];
  let last = -Infinity;
  for (let i = 1; i < grid.times.length; i++) {
    const a = grid.times[i - 1],
      b = grid.times[i];
    const x = at(a).longitude,
      y = x + signed(at(b).longitude - x);
    if (x === y) continue;
    // At most one sector boundary per five life days for the progressed Moon.
    const boundary = 45 * Math.ceil(Math.min(x, y) / 45);
    if (boundary > Math.max(x, y)) continue;
    const t = bisect(
      (time) => x + signed(at(time).longitude - x) - boundary,
      a,
      b,
    );
    if (t - last <= toleranceDays || at(t).speed === 0) continue;
    changes.push({
      instantUtc: utcAtJulianDay(t),
      index: phaseIndex(boundary + (y < x ? -1 : 0)),
    });
    last = t;
  }
  return changes;
}

function calculate(port: WesternEphemerisPort, input: TransitInput) {
  const { timePrecision } = input;
  const unknown = timePrecision === 'unknown';
  const precise = timePrecision === 'known' || timePrecision === 'exact';
  const birth = birthEpoch(
    input.birthInstantUtc,
    input.timeZone,
    unknown ? 'unknown' : 'known',
  );
  const jd = (utc: string) => birthEpoch(utc, 'UTC', 'known').jdUt;
  const now = jd(input.instantUtc),
    start = jd(input.windowStartUtc),
    end = jd(input.windowEndUtc);
  const kb = method(),
    year = kb.secondaryDaysPerYear;
  if (
    start < birth.jdUt ||
    now < birth.jdUt ||
    start >= end ||
    end - start > 100 * year
  )
    throw new RangeError(
      'Progression instants must follow birth and the window must span up to 100 years',
    );
  const natal = natalChart(port, input);
  const targets: [Planet, number][] = [];
  for (const p of kb.planets) {
    const longitude = natal.positions[p].longitude;
    if (longitude !== null) targets.push([p, longitude]);
  }
  const aspects = input.includeQuincunx
    ? [...kb.majors, 'quincunx' as const]
    : kb.majors;
  const contacts: TimedContact[] = [];
  const progress = (life: number, origin = birth.jdUt) =>
    secondaryEpoch(life, origin, year);
  const interval = natalInterval(birth, input.timeZone, timePrecision);
  const lo = progress(now, interval.lo),
    hi = progress(now, interval.hi);
  const current = progress(now);
  function position(body: Planet, t: number): Motion {
    const p = port.longitude(t, body, 'tropical');
    if (
      !Number.isFinite(p.speed) ||
      !Number.isFinite(p.longitude) ||
      p.flag !== natal.convention.ephemerisFlag
    )
      throw new RangeError('Invalid progressed ephemeris motion');
    return { longitude: wrap(p.longitude), speed: p.speed };
  }
  function stable<T>(at: (t: number) => Motion, classify: (p: Motion) => T) {
    const expected = classify(at(current));
    return motionGrid(at, lo, hi, 1 / 96).times.every(
      (t) => classify(at(t)) === expected,
    )
      ? expected
      : null;
  }
  const positions = Object.fromEntries(
    personalPlanets.map((body) => {
      const empty = {
        longitude: null,
        speed: null,
        retrograde: null,
        sign: null,
        house: null,
      };
      if (unknown && body === 'moon') return [body, empty] as const;
      const cache = new Map<number, Motion>();
      function at(t: number) {
        const hit = cache.get(t);
        if (hit) return hit;
        const p = position(body, t);
        cache.set(t, p);
        return p;
      }
      const p = at(current);
      const sign = stable(at, (v) => signs[Math.floor(v.longitude / 30)]);
      const retrograde = stable(at, (v) => v.speed < 0);
      if (targets.length) {
        const lifeAt = (t: number) => {
          const row = at(progress(t));
          return { longitude: row.longitude, speed: row.speed / year };
        };
        contacts.push(
          ...timedContacts(
            body,
            targets,
            aspects,
            kb.progressionOrb.degrees,
            lifeAt,
            motionGrid(lifeAt, start, end, gridDays),
            now,
          ),
        );
      }
      return [
        body,
        {
          longitude: precise && sign ? p.longitude : null,
          speed: precise && retrograde !== null ? p.speed / year : null,
          retrograde,
          sign,
          house:
            body === 'moon' && natal.cusps
              ? stable(at, (v) => houseOf(natal.cusps!, v.longitude))
              : null,
        },
      ] as const;
    }),
  );
  function elongation(t: number): Motion {
    const moon = position('moon', t),
      sun = position('sun', t);
    return {
      longitude: wrap(moon.longitude - sun.longitude),
      speed: moon.speed - sun.speed,
    };
  }
  const moonPhase = unknown
    ? null
    : {
        index: stable(elongation, (p) => phaseIndex(p.longitude)),
        changes: precise
          ? phaseChanges(
              (t) => {
                const p = elongation(progress(t));
                return { longitude: p.longitude, speed: p.speed / year };
              },
              start,
              end,
            )
          : [],
      };
  return {
    admin: {
      convention: {
        zodiac: natal.convention.zodiac,
        ephemerisFlag: natal.convention.ephemerisFlag,
        ...(natal.convention.timeLabel
          ? { timeLabel: natal.convention.timeLabel }
          : {}),
        progression: {
          rule: 'day-for-a-year',
          daysPerYear: year,
          orb: kb.progressionOrb,
        },
        houses: natal.convention.houses,
        toleranceDays,
        defaults: {
          angles: 'excluded',
          moonHouse: 'natal-frame',
          movers: personalPlanets,
          targets: 'natal-planets',
        },
      },
      positions,
      moonPhase,
      contacts,
      windowUtc: {
        instant: input.instantUtc,
        start: input.windowStartUtc,
        end: input.windowEndUtc,
      },
    },
  };
}
export type ProgressionResult = ReturnType<typeof calculate>;
export function createWesternProgressionEngine(port: WesternEphemerisPort) {
  return {
    id: 'western-progressions',
    featureFlag: 'engine.western.progressions',
    namespace: 'western',
    screens: ['lifeAreas'],
    inputs: [
      ...createWesternEngine(port).inputs,
      'instantUtc',
      'windowStartUtc',
      'windowEndUtc',
    ],
    factsSchema: {
      admin: 'Secondary progressed positions, phase changes and natal contacts',
    },
    computeFacts: (input: TransitInput) => calculate(port, input),
  } satisfies EngineModule<TransitInput, ProgressionResult>;
}
