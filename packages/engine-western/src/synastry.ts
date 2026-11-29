import type { EngineModule, WesternEphemerisPort } from '@bhava360/core';
import { createWesternEngine, type WesternInput } from './index';
import { contact, houseOf, method, type Point } from './method';

export interface SynastryInput {
  a: WesternInput;
  b: WesternInput;
  consent: { a: boolean; b: boolean };
  includeQuincunx?: boolean;
}
type Chart = ReturnType<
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

function overlays(source: Map<Point, number>, host: Chart) {
  const placements = [];
  if (host.cusps) {
    for (const planet of method().planets) {
      const longitude = source.get(planet);
      if (longitude !== undefined)
        placements.push({ planet, house: houseOf(host.cusps, longitude) });
    }
  }
  return placements;
}

function calculate(port: WesternEphemerisPort, input: SynastryInput) {
  if (input.consent?.a !== true || input.consent?.b !== true)
    throw new RangeError('Synastry requires consent from both participants');
  const natal = createWesternEngine(port);
  const a = natal.computeFacts(input.a).admin,
    b = natal.computeFacts(input.b).admin;
  const from = points(a),
    to = points(b);
  const kb = method();
  const contacts = [];
  for (const [x, longitudeA] of from) {
    for (const [y, longitudeB] of to) {
      const aspect = contact(
        x,
        y,
        longitudeA,
        longitudeB,
        input.includeQuincunx,
        kb.synastry.table,
      );
      if (aspect) contacts.push(aspect);
    }
  }
  const describe = (chart: Chart) => ({
    convention: chart.convention,
    houses: chart.convention.houses,
  });
  return {
    admin: {
      convention: {
        zodiac: 'tropical',
        orbs: kb.synastry,
        defaults: {
          points: [...kb.planets, 'asc', 'mc'],
          readingPairs: 'unordered',
          overlayReadings: false,
          consent: 'two-explicit-booleans',
          toneLabel: false,
        },
      },
      contacts,
      overlays: { aInB: overlays(from, b), bInA: overlays(to, a) },
      charts: { a: describe(a), b: describe(b) },
    },
  };
}
export type SynastryResult = ReturnType<typeof calculate>;
export function createWesternSynastryEngine(port: WesternEphemerisPort) {
  return {
    id: 'western-synastry',
    featureFlag: 'engine.western.synastry',
    namespace: 'western',
    screens: ['matching'],
    inputs: ['a', 'b', 'consent', 'includeQuincunx'],
    factsSchema: {
      admin:
        'Directed cross-chart contacts and reciprocal natal house overlays',
    },
    computeFacts: (input: SynastryInput) => calculate(port, input),
  } satisfies EngineModule<SynastryInput, SynastryResult>;
}
