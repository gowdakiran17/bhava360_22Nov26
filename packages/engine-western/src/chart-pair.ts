import type { WesternEphemerisPort } from '@bhava360/core';
import {
  createWesternEngine,
  natalForContacts,
  type WesternInput,
} from './index';
import { method, type Point } from './method';

export interface SynastryInput {
  a: WesternInput;
  b: WesternInput;
  consent: { a: boolean; b: boolean };
  includeQuincunx?: boolean;
}
export type Chart = ReturnType<
  ReturnType<typeof createWesternEngine>['computeFacts']
>['admin'];

function points(chart: Chart) {
  const proven = new Map<Point, number>();
  for (const p of [...method().planets, 'asc', 'mc'] as Point[]) {
    const position = p === 'asc' || p === 'mc' ? chart[p] : chart.positions[p];
    if (position?.longitude != null) proven.set(p, position.longitude);
  }
  return proven;
}

export function chartPair(
  port: WesternEphemerisPort,
  input: SynastryInput,
  allowNoon = false,
) {
  if (input.consent?.a !== true || input.consent?.b !== true)
    throw new RangeError('Synastry requires consent from both participants');
  const natal = createWesternEngine(port);
  const read = (input: WesternInput) =>
    allowNoon
      ? natalForContacts(port, input)
      : {
          chart: natal.computeFacts(input).admin,
          noon: new Map<Point, { longitude: number; arc: number }>(),
        };
  const left = read(input.a),
    right = read(input.b);
  const a = left.chart,
    b = right.chart;
  const from = points(a),
    to = points(b);
  const describe = (chart: Chart) => ({
    convention: chart.convention,
    houses: chart.convention.houses,
  });
  return {
    a,
    b,
    from,
    to,
    noonA: left.noon,
    noonB: right.noon,
    charts: { a: describe(a), b: describe(b) },
  };
}
