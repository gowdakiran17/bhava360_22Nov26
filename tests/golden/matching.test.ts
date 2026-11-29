import { beforeAll, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createVedicEngine,
  projectMatching,
  type MatchingInput,
} from '../../packages/engine-vedic/src';
import { loadCatalogue } from '../../packages/engine-vedic/src/catalogue';
import {
  compareMars,
  matchingSummary,
  parihara,
} from '../../packages/engine-vedic/src/matching';
import {
  matchingTables,
  moonState,
} from '../../packages/engine-vedic/src/matching-tables';
import ref from './matching.json';
const kb = loadCatalogue(),
  tables = matchingTables(kb);
let engine: ReturnType<typeof createVedicEngine>;
beforeAll(async () => {
  engine = createVedicEngine(await createSwissEphemeris());
});
function partner(name: string, role: 'row' | 'column') {
  return {
    ...ref.charts.find((f) => f.name === name)!,
    role,
    consent: true,
    timePrecision: 'known' as const,
  };
}
const defaults = { nadi: 'kb10', bhakoot: 'kb10' } as const;
it('reproduces every CSV vector and digest across 729 ordered star pairs, all signs and all padas', () => {
  const csv = readFileSync(
    new URL('../../kb/examples/matching-pair-reference.csv', import.meta.url),
    'utf8',
  );
  const signs = new Set<string>(),
    stars = new Set<string>();
  for (const line of csv.trim().split(/\r?\n/).slice(1)) {
    const [, i, j, north, south, hash] = line.match(
      /^(\d+),(\d+),"([^"]+)","([^"]+)",([a-f0-9]+)$/,
    )!;
    stars.add(i + '/' + j);
    const results = [];
    for (let p = 0; p < 4; p++)
      for (let q = 0; q < 4; q++) {
        const state = (star: string, quarter: number) =>
          moonState(
            ((Number(star) - 1) * 48000 + quarter * 12000 + 6000) / 3600,
          );
        const a = state(i, p),
          b = state(j, q);
        signs.add(a.sign + '/' + b.sign);
        const n = Object.values(tables.northern(a, b)).join(','),
          s = Object.values(tables.southern(a, b).agreement)
            .map(Number)
            .join(',');
        if (!p && !q) expect([n, s]).toEqual([north, south]);
        results.push(n + ',' + s);
      }
    expect(
      createHash('sha256').update(results.join('\n')).digest('hex'),
      i + '/' + j,
    ).toBe(hash);
  }
  expect(stars.size).toBe(729);
  expect(signs.size).toBe(144);
  for (const [a, b] of [
    [305, 95],
    [95, 305],
  ])
    expect(tables.northern(moonState(a), moonState(b)).bhakoot).toBe(0);
});
it('matches the independent Moon and factor benchmark in both role directions for the five fixtures', () => {
  for (const pair of ref.pairs) {
    const row = partner(pair.row, 'row'),
      column = partner(pair.column, 'column');
    const partners = [column, row] as const;
    const n = engine.computeMatching({ partners })!;
    if (n.admin.profile !== 'north') throw new Error('Wrong profile');
    expect(n.admin.moons.row).toMatchObject({
      sign: row.sign,
      star: row.star,
      pada: row.pada,
    });
    expect(Object.values(n.admin.factors)).toEqual(pair.north);
    expect(n.admin.total).toBe(pair.north.reduce((x, y) => x + y, 0));
    expect(n.admin.convention).toMatchObject({
      profile: 'north',
      parihara: defaults,
      manglik: 'library',
      ayanamsa: 'lahiri',
    });
    const s = engine.computeMatching({
      partners,
      profile: 'raman-ten-porutham',
    })!;
    if (s.admin.profile !== 'raman-ten-porutham')
      throw new Error('Wrong profile');
    expect(Object.values(s.admin.factors.agreement)).toEqual(pair.south);
    expect(s.admin).not.toHaveProperty('total');
    expect(projectMatching(s, 'en')).toBeNull();
  }
});
it('applies only the selected relief once and preserves raw values', () => {
  const cases = [
    [1, 5, 'nadi'],
    [10, 218, 'bhakoot'],
    [45, 195, 'bhakoot'],
  ] as const;
  for (const [x, y, k] of cases) {
    const a = moonState(x),
      b = moonState(y),
      raw = tables.northern(a, b);
    expect(raw[k]).toBe(0);
    expect(parihara(a, b, raw, tables.friendly(a, b), defaults)[k]).toBe(
      'soften',
    );
    expect(
      parihara(a, b, raw, tables.friendly(a, b), { ...defaults, [k]: 'raman' })[
        k
      ],
    ).toBe('cancel');
    expect(raw).toEqual(tables.northern(a, b));
  }
});
it('resolves band endpoints, surviving cautions, and Kuja differences', () => {
  const points = { nadi: 8, bhakoot: 7 },
    none = { nadi: null, bhakoot: null },
    mars = { balanced: false, difference: false };
  for (const [total, tone] of [
    [0, 'Take care'],
    [17.5, 'Take care'],
    [18, 'Steady'],
    [24.5, 'Steady'],
    [25, 'Supportive'],
    [36, 'Supportive'],
  ] as const)
    expect(matchingSummary(total, points, none, mars).tone).toBe(tone);
  expect(matchingSummary(27, { ...points, nadi: 0 }, none, mars).tone).toBe(
    'Steady',
  );
  expect(
    matchingSummary(
      27,
      { ...points, nadi: 0 },
      { ...none, nadi: 'cancel' },
      mars,
    ).tone,
  ).toBe('Supportive');
  expect(
    matchingSummary(27, points, none, { ...mars, difference: true }).tone,
  ).toBe('Steady');
});
it('keeps each natal Manglik result, applies balance only after natal relief and within the same school', () => {
  const a = partner('Asha', 'row'),
    b = partner('Ravi', 'column');
  const result = engine.computeMatching({ partners: [a, b] })!;
  for (const [p, natal] of [
    [a, result.admin.mars.row],
    [b, result.admin.mars.column],
  ] as const) {
    const original = engine.computeStrength(p).admin.doshas['mars-partnership'];
    expect(natal).toEqual(original);
  }
  const active = {
    id: 'vedic.doshas.mars-partnership',
    formed: true,
    effects: [],
    reasons: [],
    survives: true,
  };
  expect(compareMars(kb, active, active, 'library')).toMatchObject({
    balanced: true,
    difference: false,
  });
  expect(
    compareMars(kb, active, { ...active, survives: false }, 'library'),
  ).toMatchObject({ balanced: false, difference: true });
  expect(compareMars(kb, active, active, 'rath')).toMatchObject({
    balanced: false,
    difference: true,
  });
  expect(
    projectMatching(
      engine.computeMatching({ partners: [a, b], manglik: 'raman' }),
      'en',
    ),
  ).toBeNull();
});
it('withholds missing consent, missing or duplicated roles, and an unstable birth Moon', () => {
  const a = partner('Dev', 'row'),
    b = partner('Kabir', 'column');
  for (const overrides of [
    { consent: undefined },
    { consent: false },
    { role: undefined },
    { role: 'column' },
    { timePrecision: 'unknown' },
  ] as const) {
    expect(
      engine.computeMatching({ partners: [{ ...a, ...overrides }, b] }),
    ).toBeNull();
  }
  expect(
    engine.computeMatching({ partners: [a, { ...b, consent: false }] }),
  ).toBeNull();
  expect(projectMatching(null, 'en')).toBeNull();
});
it('projects only localized qualitative copy for all required locales', () => {
  const input: MatchingInput = {
    partners: [partner('Asha', 'row'), partner('Meera', 'column')],
  };
  const result = engine.computeMatching(input);
  const tones = new Set<string>();
  for (const locale of ['en', 'kn', 'hi'] as const) {
    const out = projectMatching(result, locale)!;
    expect(Object.keys(out).sort()).toEqual(['localized_tone', 'user_text']);
    expect(out.user_text.length).toBeGreaterThan(2);
    expect(out.user_text.join(' ')).not.toMatch(/[\p{N}%]/u);
    tones.add(out.localized_tone);
  }
  expect(tones.size).toBe(3);
});

it('uses the inclusive Vashya half-sign boundary and keeps mixed-school options out of the southern record', () => {
  for (const [boundary, classes] of [
    [255, [1, 0]],
    [285, [0, 2]],
  ] as const) {
    expect(
      [boundary - 1e-8, boundary].map((lon) => tables.vashya(moonState(lon))),
    ).toEqual(classes);
  }
  const partners = [
    partner('Ravi', 'row'),
    partner('Meera', 'column'),
  ] as const;
  expect(() =>
    engine.computeMatching({
      partners,
      profile: 'raman-ten-porutham',
      parihara: defaults,
    }),
  ).toThrow();
  const result = engine.computeMatching({
    partners,
    manglik: 'regional-lagna',
    regionalList: 'four',
  })!;
  expect(result.admin.convention).toMatchObject({
    reference: 'lagna',
    regionalList: 'four',
  });
  expect(projectMatching(result, 'en')).toBeNull();
});
