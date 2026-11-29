import {
  birthEpoch,
  type EngineModule,
  type WesternEphemerisPort,
} from '@bhava360/core';
import {
  createWesternEngine,
  natalForContacts,
  type WesternInput,
} from './index';
import { houseOf, method, signs, wrap, type Point } from './method';
import { motionGrid, toleranceDays, type Motion } from './transit-solver';

import { timedContacts, type TimedContact } from './timed-contacts';
export interface TransitInput extends WesternInput {
  instantUtc: string;
  windowStartUtc: string;
  windowEndUtc: string;
}

function calculate(port: WesternEphemerisPort, input: TransitInput) {
  const epoch = (utc: string) => birthEpoch(utc, 'UTC', 'known').jdUt;
  const start = epoch(input.windowStartUtc),
    end = epoch(input.windowEndUtc),
    now = epoch(input.instantUtc);
  if (end <= start || end - start > 400)
    throw new RangeError('Transit window must span up to 400 days');
  const { chart: natal, noon } = natalForContacts(port, input);
  const kb = method(),
    orb = kb.transitOrb.degrees;
  const targets: [Point, number, number?][] = [...noon].map(([p, v]) => [
    p,
    v.longitude,
    v.arc,
  ]);
  for (const p of [...kb.planets, 'asc', 'mc'] as Point[]) {
    const lon = (p === 'asc' || p === 'mc' ? natal[p] : natal.positions[p])
      ?.longitude;
    if (lon != null) targets.push([p, lon]);
  }
  const aspects = input.includeQuincunx
    ? [...kb.majors, 'quincunx' as const]
    : kb.majors;
  const contacts: TimedContact[] = [];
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
      if (targets.length && mover !== 'moon') {
        const grid = motionGrid(at, start, end, 1 / 4);
        contacts.push(
          ...timedContacts(mover, targets, aspects, orb, at, grid, now),
        );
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
        ...(natal.convention.timeLabel
          ? {
              timeLabel: natal.convention.timeLabel,
              widening: 'full-day-arc' as const,
            }
          : {}),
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
