import { contact, houseOf, method, type Point } from './method';
import type { EngineModule, WesternEphemerisPort } from '@bhava360/core';
import {
  chartPair,
  type Chart,
  type SynastryInput as PairInput,
} from './chart-pair';
export type Names = { a: string; b: string };
export interface SynastryInput extends PairInput {
  names?: Names;
}
const displayNames = new WeakMap<object, Names>();
export const namesForDisplay = (result: object) => displayNames.get(result);
function cleanName(value: string) {
  return [...value.replace(/[\p{Cc}\p{Cf}]/gu, '').trim()]
    .slice(0, 40)
    .join('')
    .trimEnd();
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
  const { a, b, from, to, noonA, noonB, charts } = chartPair(port, input, true);
  const approximate =
    input.a.timePrecision === 'unknown' || input.b.timePrecision === 'unknown';
  const longitudes = (known: Map<Point, number>, noon: typeof noonA) =>
    new Map([
      ...known,
      ...Array.from(noon, ([p, v]) => [p, v.longitude] as const),
    ]);
  const kb = method();
  const contacts = [];
  const left = longitudes(from, noonA),
    right = longitudes(to, noonB);
  for (const [x, longitudeA] of left) {
    for (const [y, longitudeB] of right) {
      const aspect = contact(
        x,
        y,
        longitudeA,
        longitudeB,
        input.includeQuincunx,
        kb.synastry.table,
        (noonA.get(x)?.arc ?? 0) + (noonB.get(y)?.arc ?? 0),
      );
      if (aspect)
        contacts.push({
          ...aspect,
          owner: { a: x, b: y },
          ...(approximate
            ? { deviation: null, approximate: true as const }
            : {}),
        });
    }
  }
  const result = {
    admin: {
      convention: {
        zodiac: 'tropical',
        orbs: kb.synastry,
        ...(approximate
          ? {
              timeLabel: 'birth-time-not-known' as const,
              widening: 'full-day-arc' as const,
            }
          : {}),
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
  if (input.names)
    displayNames.set(result, {
      a: cleanName(input.names.a),
      b: cleanName(input.names.b),
    });
  return result;
}
export type SynastryResult = ReturnType<typeof calculate>;
export function createWesternSynastryEngine(port: WesternEphemerisPort) {
  return {
    id: 'western-synastry',
    featureFlag: 'engine.western.synastry',
    namespace: 'western',
    screens: ['matching'],
    inputs: ['a', 'b', 'consent', 'includeQuincunx', 'names'],
    factsSchema: {
      admin:
        'Directed cross-chart contacts and reciprocal natal house overlays',
    },
    computeFacts: (input: SynastryInput) => calculate(port, input),
  } satisfies EngineModule<SynastryInput, SynastryResult>;
}
