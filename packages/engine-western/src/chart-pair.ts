import type { WesternEphemerisPort } from '@bhava360/core';
import { createWesternEngine, type WesternInput } from './index';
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

export function chartPair(port: WesternEphemerisPort, input: SynastryInput) {
  if (input.consent?.a !== true || input.consent?.b !== true)
    throw new RangeError('Synastry requires consent from both participants');
  const natal = createWesternEngine(port);
  const a = natal.computeFacts(input.a).admin,
    b = natal.computeFacts(input.b).admin;
  const from = points(a),
    to = points(b);
  const describe = (chart: Chart) => ({
    convention: chart.convention,
    houses: chart.convention.houses,
  });
  return { a, b, from, to, charts: { a: describe(a), b: describe(b) } };
}
