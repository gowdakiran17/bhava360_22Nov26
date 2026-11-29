import type { EngineModule, WesternEphemerisPort } from '@bhava360/core';
import { chartPair, type Chart, type SynastryInput } from './chart-pair';
export type { SynastryInput } from './chart-pair';
import { contact, houseOf, method, type Point } from './method';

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
  const { a, b, from, to, charts } = chartPair(port, input);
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
      charts,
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
