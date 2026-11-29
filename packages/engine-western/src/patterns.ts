import type {
  ClassicalPlanet,
  EngineModule,
  WesternEphemerisPort,
} from '@bhava360/core';
import { createWesternEngine, type WesternInput } from './index';
import {
  method,
  personalPlanets,
  signs,
  type Aspect,
  type Planet,
} from './method';
type Chart = ReturnType<
  ReturnType<typeof createWesternEngine>['computeFacts']
>['admin'];
type Sign = (typeof signs)[number];
const elements = ['fire', 'earth', 'air', 'water'] as const;
const faces = [
  'mars',
  'sun',
  'venus',
  'mercury',
  'moon',
  'saturn',
  'jupiter',
] as const;
function element(sign: Sign | null) {
  return sign === null ? null : elements[signs.indexOf(sign) % 4];
}
function dignity(body: ClassicalPlanet, position: Chart['positions'][string]) {
  const table = method().traditional;
  const { sign, longitude } = position;
  if (sign === null) return null;
  const index = signs.indexOf(sign),
    opposite = (index + 6) % 12;
  return {
    sign,
    domicile: table.domicile[index] === body,
    exaltation: table.exaltation_zero_based[body] === index,
    detriment: table.domicile[opposite] === body,
    fall: table.exaltation_zero_based[body] === opposite,
    triplicity: table.triplicity_day_night_participating[element(sign)!],
    term:
      longitude === null
        ? null
        : table.egyptian_bounds[index].find(
            ([, end]) => longitude % 30 < end,
          )![0],
    face: longitude === null ? null : faces[Math.floor(longitude / 10) % 7],
  };
}

interface Pattern {
  kind: 'grand-trine' | 't-square' | 'yod' | 'stellium';
  members: Planet[];
  apex: Planet | null;
  edges: { a: Planet; b: Planet; aspect: Aspect }[];
  element?: (typeof elements)[number] | null;
  sign?: Sign;
}
const yodOrb = { degrees: 2.5, source: 'default', range: [2, 3] } as const;
function patternsFor(chart: Chart) {
  const kb = method(),
    bodies = [...kb.planets].sort();
  const key = (a: string, b: string) => (a < b ? a + '/' + b : b + '/' + a);
  const aspects = new Map(chart.aspects.map((e) => [key(e.a, e.b), e.aspect]));
  const patterns: Pattern[] = [];
  for (const [i, a] of bodies.entries()) {
    for (const b of bodies.slice(i + 1)) {
      const base = aspects.get(key(a, b));
      for (const kind of ['grand-trine', 't-square', 'yod'] as const) {
        const [baseAspect, left, right] = kb.geometry[kind].edges;
        if (base !== baseAspect) continue;
        for (const c of bodies) {
          if (c === a || c === b || (kind === 'grand-trine' && c < b)) continue;
          if (kind === 'yod') {
            const apex = chart.positions[c].longitude;
            if (
              apex === null ||
              ![a, b].every((body) => {
                const lon = chart.positions[body].longitude;
                if (lon === null) return false;
                const distance = Math.abs(lon - apex);
                return (
                  Math.abs(Math.min(distance, 360 - distance) - 150) <=
                  yodOrb.degrees
                );
              })
            )
              continue;
          } else if (
            aspects.get(key(a, c)) !== left ||
            aspects.get(key(b, c)) !== right
          )
            continue;
          const members = [a, b, c].sort();
          const pattern: Pattern = {
            kind,
            members,
            apex: kind === 'grand-trine' ? null : c,
            edges: [
              { a, b, aspect: base },
              { a, b: c, aspect: left },
              { a: b, b: c, aspect: right },
            ],
          };
          if (kind === 'grand-trine') {
            const shared = members.map((g) => element(chart.positions[g].sign));
            pattern.element = shared.every((e) => e === shared[0])
              ? shared[0]
              : null;
          }
          patterns.push(pattern);
        }
      }
    }
  }
  for (const sign of signs) {
    const members = bodies.filter((g) => chart.positions[g].sign === sign);
    if (
      members.length >= kb.geometry.stellium.minimum_bodies &&
      personalPlanets.some((p) => members.includes(p))
    )
      patterns.push({ kind: 'stellium', sign, members, apex: null, edges: [] });
  }
  return patterns;
}
function calculate(port: WesternEphemerisPort, input: WesternInput) {
  const kb = method();
  const chart = createWesternEngine(port).computeFacts({
    ...input,
    includeQuincunx: true,
  }).admin;
  const patterns = patternsFor(chart);
  const natal = input.includeQuincunx
    ? chart
    : {
        ...chart,
        aspects: chart.aspects.filter((e) => e.aspect !== 'quincunx'),
      };
  const classical = Object.keys(
    kb.traditional.exaltation_zero_based,
  ) as ClassicalPlanet[];
  const dignities = Object.fromEntries(
    classical.map((g) => [g, dignity(g, chart.positions[g])] as const),
  );
  return {
    admin: {
      convention: {
        ...chart.convention,
        edgeOrder: kb.edgeOrder,
        locators: [
          'western/profile.yaml#pattern_geometry',
          'western/profile.yaml#pattern_edge_order',
          ...Object.keys(kb.geometry).map((k) => 'western.patterns.' + k),
          'western/dignities/traditional.yaml',
        ],
        defaults: {
          outerPlanetDignities: false,
          patternOrbs: 'natal',
          stellium: 'same-sign-with-personal-planet',
          yodQuincunxOrb: yodOrb,
          sect: {
            selection: 'deferred',
            triplicityRulers: 'dorothean-day-night',
          },
          sectTriplicity: 'deferred',
          unsupportedPatterns: ['grand-cross', 'kite'],
        },
      },
      patterns,
      dignities,
      natal,
    },
  };
}
export type PatternResult = ReturnType<typeof calculate>;
export function createWesternPatternEngine(port: WesternEphemerisPort) {
  return {
    id: 'western-patterns',
    featureFlag: 'engine.western.patterns',
    namespace: 'western',
    inputs: createWesternEngine(port).inputs,
    factsSchema: {
      admin: 'Natal planetary patterns and classical essential dignities',
    },
    computeFacts: (input: WesternInput) => calculate(port, input),
  } satisfies Omit<EngineModule<WesternInput, PatternResult>, 'screens'>;
}
