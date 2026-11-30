import type { EngineModule, WesternEphemerisPort } from '@bhava360/core';
import { chartPair, type SynastryInput } from './chart-pair';
import { contact, method, signs, wrap, type Point } from './method';

export interface CompositeInput extends SynastryInput {
  r3Enabled?: boolean;
}
const antipodeTolerance = 1e-9;

function calculate(port: WesternEphemerisPort, input: CompositeInput) {
  const { from, to, charts } = chartPair(port, input, 'Composite');
  const kb = method();
  const pointSet: Point[] = [...kb.planets, 'asc', 'mc'];
  const points = [];
  const withheld: {
    point: Point;
    reason: 'antipode' | 'unproven-longitude';
  }[] = [];
  for (const point of pointSet) {
    const a = from.get(point),
      b = to.get(point);
    if (a === undefined || b === undefined) {
      withheld.push({ point, reason: 'unproven-longitude' });
      continue;
    }
    // A canonical starting point gives bit-identical geometry in both orders.
    const start = Math.min(a, b),
      distance = Math.max(a, b) - start;
    if (
      distance >= 180 - antipodeTolerance &&
      distance <= 180 + antipodeTolerance
    ) {
      withheld.push({ point, reason: 'antipode' });
      continue;
    }
    const arc = distance > 180 ? distance - 360 : distance;
    const longitude = wrap(start + arc / 2);
    points.push({
      point,
      longitude,
      sign: signs[Math.floor(longitude / 30)],
      sourceLongitudes: { a, b },
    });
  }
  const aspects = [];
  for (const [i, left] of points.entries()) {
    for (const right of points.slice(i + 1)) {
      const hit = contact(
        left.point,
        right.point,
        left.longitude,
        right.longitude,
        input.includeQuincunx,
        kb.composite.table,
      );
      if (hit) aspects.push(hit);
    }
  }
  return {
    admin: {
      convention: {
        zodiac: 'tropical',
        ...(charts.a.convention.timeLabel || charts.b.convention.timeLabel
          ? { timeLabel: 'birth-time-not-known' as const }
          : {}),
        orbs: kb.composite,
        r3Enabled: input.r3Enabled === true,
        defaults: {
          points: pointSet,
          angles: 'plain-midpoints-without-houses',
          antipodes: 'withhold',
          antipodeToleranceDegrees: antipodeTolerance,
          angleAspects: 'composite-table',
          consent: 'two-explicit-booleans',
          toneLabel: false,
        },
      },
      points,
      withheld,
      aspects,
      charts,
    },
  };
}
export type CompositeResult = ReturnType<typeof calculate>;
export function createWesternCompositeEngine(port: WesternEphemerisPort) {
  return {
    id: 'western-composite',
    featureFlag: 'engine.western.composite',
    namespace: 'western',
    screens: [],
    inputs: ['a', 'b', 'consent', 'includeQuincunx', 'r3Enabled'],
    factsSchema: {
      admin: 'Composite midpoints, aspects and source chart conventions',
    },
    computeFacts: (input: CompositeInput) => calculate(port, input),
  } satisfies EngineModule<CompositeInput, CompositeResult>;
}
