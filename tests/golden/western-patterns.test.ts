import { beforeAll, expect, it } from 'vitest';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createWesternPatternEngine,
  projectWesternPatterns,
} from '../../packages/engine-western/src';
import { type Planet } from '../../packages/engine-western/src/method';
import natal from './western.json';
import ref from './western-patterns.json';

const input = (name: string) => ({
  ...natal.charts.find((c) => c.name === name)!,
  timePrecision: 'known' as const,
});
let engine: ReturnType<typeof createWesternPatternEngine>;
beforeAll(async () => {
  engine = createWesternPatternEngine(await createSwissEphemeris());
});
it.each(ref.charts)('matches independent Moshier patterns for $name', (f) => {
  const { patterns } = engine.computeFacts(input(f.name)).admin;
  const actual = patterns.map(({ kind, members, apex }) => ({
    kind,
    members,
    apex,
  }));
  expect(actual).toHaveLength(f.patterns.length);
  expect(actual).toEqual(expect.arrayContaining(f.patterns));
});

function scenario(positions: Partial<Record<Planet, number>>) {
  return createWesternPatternEngine({
    tropicalHouses: () => null,
    longitude: (_t, body) => ({
      longitude: positions[body as Planet] ?? 45,
      speed: 0,
      flag: 'SEFLG_MOSEPH',
    }),
  }).computeFacts(input('Asha'));
}
const trio = ['uranus', 'neptune', 'pluto'] as const;
it.each(ref.geometry)('reproduces KB geometry $kind $points', (row) => {
  const members = row.kind === 'stellium' ? ['sun', 'neptune', 'pluto'] : trio;
  const bodies = [...members, 'saturn'];
  const result = scenario(
    Object.fromEntries(row.points.map((degree, i) => [bodies[i], degree])),
  );
  const match = result.admin.patterns.find(
    (p) =>
      p.kind === row.kind &&
      JSON.stringify(p.members) === JSON.stringify([...members].sort()),
  );
  expect(Boolean(match)).toBe(row.found);
  if (match && ['yod', 't-square'].includes(row.kind)) {
    expect(match.apex).toBe(trio[0]);
    expect(match.edges.map((e) => e.aspect)).toEqual(
      row.kind === 'yod'
        ? ['sextile', 'quincunx', 'quincunx']
        : ['opposition', 'square', 'square'],
    );
    expect(match.edges.slice(1).every((e) => e.b === match.apex)).toBe(true);
  }
  expect(result.admin.natal.aspects.some((e) => e.aspect === 'quincunx')).toBe(
    false,
  );
});

it('accepts either inclusive trine boundary with luminary widening and preserves out-of-sign geometry', () => {
  for (const side of [-1, 1]) {
    const pattern = (offset: number) =>
      scenario({
        sun: (360 + side * (8 + offset)) % 360,
        uranus: 120,
        neptune: 240,
      }).admin.patterns.find(
        (p) =>
          p.kind === 'grand-trine' &&
          p.members.join(',') === 'neptune,sun,uranus',
      );
    expect(pattern(0)).toBeDefined();
    expect(pattern(0.0001)).toBeUndefined();
    expect(pattern(0)?.element).toBe(side < 0 ? null : 'fire');
  }
});
it('emits one maximal stellium per sign', () => {
  const { patterns } = scenario({ sun: 1, moon: 5, mars: 20, pluto: 29 }).admin;
  const clusters = patterns.filter((p) => p.kind === 'stellium');
  expect(clusters.map((p) => p.sign)).toEqual(['aries', 'taurus']);
  expect(clusters[0].members).toEqual(['mars', 'moon', 'pluto', 'sun']);
});
it('uses zero-inclusive bounds, next-sign boundaries and the continuous face cycle', () => {
  const { dignities: d } = scenario({
    sun: 0,
    moon: 30,
    mercury: 6,
    venus: 29.9999,
    mars: 180,
    jupiter: 90,
    saturn: 359.99,
  }).admin;
  expect(Object.keys(d)).toHaveLength(7);
  expect(d.sun).toMatchObject({
    exaltation: true,
    term: 'jupiter',
    face: 'mars',
    triplicity: ['sun', 'jupiter', 'saturn'],
  });
  expect(d.moon).toMatchObject({
    sign: 'taurus',
    exaltation: true,
    term: 'venus',
    face: 'mercury',
  });
  expect(d.mercury?.term).toBe('venus');
  expect(d.venus).toMatchObject({
    detriment: true,
    term: 'saturn',
    face: 'venus',
  });
  expect(d.mars?.detriment).toBe(true);
  expect(d.saturn?.face).toBe('mars');
  expect(scenario({ sun: 180, moon: 100 }).admin.dignities.sun?.fall).toBe(
    true,
  );
  expect(scenario({ moon: 100 }).admin.dignities.moon?.domicile).toBe(true);
});
it('withholds unstable Dev edges and degree dignities, retaining the stable T-square', () => {
  const r = engine.computeFacts({
    ...input('Dev'),
    timePrecision: 'unknown',
  }).admin;
  const triangles = r.patterns
    .filter((p) => p.kind !== 'stellium')
    .map(({ kind, members, apex }) => ({ kind, members, apex }));
  expect(triangles).toHaveLength(ref.devStableTriangles.length);
  expect(triangles).toEqual(expect.arrayContaining(ref.devStableTriangles));
  expect(r.dignities.sun).toMatchObject({
    sign: 'capricorn',
    term: null,
    face: null,
  });
  for (const pattern of r.patterns)
    for (const edge of pattern.edges)
      expect(
        r.natal.aspects.some(
          (e) =>
            e.aspect === edge.aspect &&
            [e.a, e.b].includes(edge.a) &&
            [e.a, e.b].includes(edge.b),
        ),
      ).toBe(true);
});
it('projects approved localized pattern copy with Steady tone only', () => {
  const r = scenario({ sun: 5, moon: 10, mercury: 15 });
  expect(
    projectWesternPatterns(r, 'en', new Set(['western.dignities.traditional'])),
  ).toBeNull();
  const tones = new Set(),
    words = new Set();
  for (const locale of ['en', 'kn', 'hi'] as const) {
    const view = projectWesternPatterns(
      r,
      locale,
      new Set(['western.patterns.stellium']),
    )!;
    expect(Object.keys(view).sort()).toEqual(['localized_tone', 'user_text']);
    if (locale === 'en') expect(view.localized_tone).toBe('Steady');
    tones.add(view.localized_tone);
    expect(view.user_text).toHaveLength(1);
    words.add(view.user_text[0]);
  }
  expect(tones.size).toBe(3);
  expect(words.size).toBe(3);
});

it('requires a personal planet for stellia and proven 2.5-degree edges for Yods', () => {
  expect(
    scenario({ uranus: 1, neptune: 5, pluto: 10 }).admin.patterns.some(
      (p) => p.kind === 'stellium' && p.sign === 'aries',
    ),
  ).toBe(false);
  for (const offset of [2.4, 2.6]) {
    const r = scenario({ sun: 150 + offset, uranus: 0, neptune: 300 });
    expect(
      r.admin.patterns.some(
        (p) =>
          p.kind === 'yod' &&
          p.apex === 'sun' &&
          p.members.join(',') === 'neptune,sun,uranus',
      ),
    ).toBe(offset < 2.5);
    expect(r.admin.convention.defaults.sect).toEqual({
      selection: 'deferred',
      triplicityRulers: 'dorothean-day-night',
    });
  }
  expect(engine).not.toHaveProperty('screens');
});

it('withholds a Yod without proven longitudes even when every noon edge is exact', () => {
  const stub = createWesternPatternEngine({
    tropicalHouses: () => null,
    longitude: (_t, body) => ({
      longitude:
        body === 'sun'
          ? 150
          : body === 'uranus'
            ? 0
            : body === 'neptune'
              ? 300
              : 45,
      speed: 0,
      flag: 'SEFLG_MOSEPH',
    }),
  });
  const dev = input('Dev');
  expect(
    stub.computeFacts(dev).admin.patterns.some((p) => p.kind === 'yod'),
  ).toBe(true);
  expect(
    stub
      .computeFacts({ ...dev, timePrecision: 'unknown' })
      .admin.patterns.some((p) => p.kind === 'yod'),
  ).toBe(false);
});
