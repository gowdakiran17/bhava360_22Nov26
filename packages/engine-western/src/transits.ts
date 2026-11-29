import {
  birthEpoch,
  utcAtJulianDay,
  type EngineModule,
  type WesternEphemerisPort,
} from '@bhava360/core';
import { createWesternEngine, type WesternInput } from './index';
import {
  houseOf,
  method,
  signs,
  wrap,
  type Aspect,
  type Planet,
  type Point,
} from './method';
import {
  motionGrid,
  signed,
  solvePasses,
  toleranceDays,
  type Motion,
} from './transit-solver';

export interface TransitInput extends WesternInput {
  instantUtc: string;
  windowStartUtc: string;
  windowEndUtc: string;
}
interface TransitContact {
  mover: Planet;
  target: Point;
  aspect: Aspect;
  orientedAngle: number;
  inOrb: boolean;
  state: 'applying' | 'exact' | 'separating';
  passes: {
    enter: string | null;
    leave: string | null;
    exact: string[];
    stations: string[];
    clipped: boolean;
  }[];
}

function calculate(port: WesternEphemerisPort, input: TransitInput) {
  const epoch = (utc: string) => birthEpoch(utc, 'UTC', 'known').jdUt;
  const start = epoch(input.windowStartUtc),
    end = epoch(input.windowEndUtc),
    now = epoch(input.instantUtc);
  if (end <= start || end - start > 400)
    throw new RangeError('Transit window must span up to 400 days');
  const natal = createWesternEngine(port).computeFacts(input).admin;
  const kb = method(),
    orb = kb.transitOrb.degrees;
  const targets: [Point, number][] = [];
  for (const p of [...kb.planets, 'asc', 'mc'] as Point[]) {
    const lon = (p === 'asc' || p === 'mc' ? natal[p] : natal.positions[p])
      ?.longitude;
    if (lon != null) targets.push([p, lon]);
  }
  const aspects = input.includeQuincunx
    ? [...kb.majors, 'quincunx' as const]
    : kb.majors;
  const contacts: TransitContact[] = [];
  const positions = Object.fromEntries(
    kb.planets.map((mover) => {
      const cache = new Map<number, Motion>();
      function at(t: number) {
        const hit = cache.get(t);
        if (hit) return hit;
        const p = port.longitude(t, mover, 'tropical');
        if (!Number.isFinite(p.longitude) || !Number.isFinite(p.speed))
          throw new RangeError('Invalid transit motion');
        if (p.flag !== natal.convention.ephemerisFlag)
          throw new Error('Mixed ephemerides in transit');
        const row = { longitude: wrap(p.longitude), speed: p.speed };
        cache.set(t, row);
        return row;
      }
      const current = at(now);
      if (targets.length) {
        const grid = motionGrid(
          at,
          start,
          end,
          mover === 'moon' ? 1 / 96 : 1 / 4,
        );
        for (const [target, lon] of targets)
          for (const aspect of aspects) {
            const angle = kb.orbs[aspect].angle;
            for (const orientedAngle of angle === 0 || angle === 180
              ? [angle]
              : [angle, -angle]) {
              const deviation = (t: number) =>
                signed(at(t).longitude - lon - orientedAngle);
              const d = deviation(now);
              const inOrb = Math.abs(d) <= orb;
              const passes = solvePasses(deviation, grid, orb);
              if (!passes.length && !inOrb) continue;
              const state =
                Math.abs(d) <=
                Math.max(1e-9, Math.abs(current.speed) * toleranceDays)
                  ? 'exact'
                  : d * current.speed < 0
                    ? 'applying'
                    : 'separating';
              contacts.push({
                mover,
                target,
                aspect,
                orientedAngle,
                inOrb,
                state,
                passes: passes.map((p) => ({
                  clipped: p.clipped,
                  enter: p.enter === null ? null : utcAtJulianDay(p.enter),
                  leave: p.leave === null ? null : utcAtJulianDay(p.leave),
                  exact: p.exact.map(utcAtJulianDay),
                  stations: p.stations.map(utcAtJulianDay),
                })),
              });
            }
          }
      }
      return [
        mover,
        {
          ...current,
          retrograde: current.speed < 0,
          sign: signs[Math.floor(current.longitude / 30)],
          house: natal.cusps ? houseOf(natal.cusps, current.longitude) : null,
        },
      ] as const;
    }),
  );
  return {
    admin: {
      convention: {
        zodiac: natal.convention.zodiac,
        ephemerisFlag: natal.convention.ephemerisFlag,
        transitOrb: kb.transitOrb,
        houses: natal.convention.houses,
        toleranceDays,
      },
      positions,
      contacts,
      windowUtc: {
        start: input.windowStartUtc,
        end: input.windowEndUtc,
        instant: input.instantUtc,
      },
    },
  };
}
export function createWesternTransitEngine(port: WesternEphemerisPort) {
  return {
    id: 'western-transits',
    featureFlag: 'engine.western.transits',
    namespace: 'western',
    screens: ['today', 'lifeAreas'],
    inputs: [
      ...createWesternEngine(port).inputs,
      'instantUtc',
      'windowStartUtc',
      'windowEndUtc',
    ],
    factsSchema: {
      admin: 'Tropical transit positions and natal contact passes',
    },
    computeFacts: (input: TransitInput) => calculate(port, input),
  } satisfies EngineModule<TransitInput, TransitResult>;
}
export type TransitResult = ReturnType<typeof calculate>;
