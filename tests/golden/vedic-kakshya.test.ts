import { beforeAll, expect, it } from 'vitest';
import { utcNanoseconds } from '../../packages/core/src';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createVedicTransitAreaEngine,
  projectVedicTransitAreas,
  type VedicTransitAreaInput,
} from '../../packages/engine-vedic/src';
import { loadCatalogue } from '../../packages/engine-vedic/src/catalogue';
import { intersectDasha } from '../../packages/engine-vedic/src/transit-links';
import gold from './vedic-kakshya.json';
import natal from './vedic.json';
import periods from './vedic-dasha-window.json';

let port: Awaited<ReturnType<typeof createSwissEphemeris>>;
let engine: ReturnType<typeof createVedicTransitAreaEngine>;
beforeAll(async () => {
  port = await createSwissEphemeris();
  engine = createVedicTransitAreaEngine(port);
});
function query(
  windowStartUtc: string,
  windowEndUtc: string,
  overrides: Partial<VedicTransitAreaInput> = {},
  calculator = engine,
) {
  return calculator.computeFacts({
    birthInstantUtc: '1999-01-20T08:30:00Z',
    latitude: 12.97,
    longitude: 77.59,
    timeZone: 'Asia/Kolkata',
    timePrecision: 'known',
    areas: ['career'],
    windowStartUtc,
    windowEndUtc,
    ...overrides,
  });
}
function secondsApart(a: string, b: string) {
  return Math.abs(Number(utcNanoseconds(a) - utcNanoseconds(b)) / 1e9);
}
it('reads the eight KB contributors in zodiacal order', () => {
  const calc =
    loadCatalogue().rules['vedic.strength-ashtakavarga.kakshya'].rule
      .calculation;
  expect(calc.lords).toEqual([
    'saturn',
    'jupiter',
    'mars',
    'sun',
    'venus',
    'mercury',
    'moon',
    'lagna',
  ]);
  expect(calc.width_arcminutes).toBe(225);
});
it('matches the Swiss within-sign Saturn crossing and both independent raw bits', () => {
  const g = gold.saturn,
    r = query(g.start, g.end);
  expect(r.kakshya.some((k) => k.body === 'jupiter')).toBe(true);
  const rows = r.kakshya.filter((k) => k.body === 'saturn');
  expect(rows.map((k) => [k.lord, k.sign, k.contributorMark])).toEqual([
    ['moon', g.sign, g.marks[0]],
    ['lagna', g.sign, g.marks[1]],
  ]);
  expect(rows[0].endUtc).toBe(rows[1].startUtc);
  expect(secondsApart(rows[0].endUtc, g.at)).toBeLessThan(1);
});
it('withholds an unstable Lagna subdivision while retaining the stable Moon contributor', () => {
  const g = gold.saturn,
    r = query(g.start, g.end, {
      birthInstantUtc: '1999-01-20T08:00:00Z',
      timePrecision: '±15 min',
    });
  expect(
    r.kakshya.filter((k) => k.body === 'saturn').map((k) => k.lord),
  ).toEqual(['moon']);
});
it.each([
  ['maha', 'jupiter', 'jupiter', '2014-01-24', '2014-02-01', 'startUtc'],
  ['antar', 'venus', 'jupiter', '2001-03-02', '2001-03-09', 'endUtc'],
] as const)(
  'clips a continuous natal contact at the independently dated %s change',
  (level, body, target, a, b, edge) => {
    const start = a + 'T00:00:00Z';
    const end = b + 'T00:00:00Z';
    const cutoff = Date.parse(start) / 86400000 + 2440586.5;
    // Hold transit Jupiter in its natal sign around the independent Maha boundary.
    const calculator = level === 'maha'
      ? createVedicTransitAreaEngine({
          ...port,
          longitude: (jd, graha, mode) => {
            const position = port.longitude(jd, graha, mode);
            return jd > cutoff && graha === 'jupiter'
              ? { ...position, longitude: natal.fixtures[0].positions.jupiter.longitude, speed: 0 }
              : position;
          },
        })
      : engine;
    const r = query(start, end, {}, calculator);
    expect(
      r.natalLinks.filter((c) => c.body === body && c.target === target),
    ).toMatchObject([
      { startUtc: start, endUtc: end, reference: 'moon', rank: 'primary' },
    ]);
    const links = r.dashaLinks.filter(
      (c) => c.body === body && c.target === target && c.levels.includes(level),
    );
    expect(links.length).toBeGreaterThan(0);
    const boundary = periods.boundaries.find((p) => p.level === level)!.at;
    const actual =
      edge === 'startUtc' ? links[0].startUtc : links[links.length - 1].endUtc;
    expect(secondsApart(actual, boundary)).toBeLessThan(1);
    for (let i = 1; i < links.length; i++)
      expect(
        utcNanoseconds(links[i].startUtc) >=
          utcNanoseconds(links[i - 1].endUtc),
      ).toBe(true);
  },
);
it('deduplicates coincident period lords and includes exactly one day of overlap', () => {
  const startUtc = '2026-01-01T00:00:00Z',
    endUtc = '2026-01-02T00:00:00Z';
  const c = {
    startUtc,
    endUtc,
    target: 'venus',
    body: 'sun',
    reference: 'moon',
    rank: 'primary',
    tag: 'MODERN/POPULAR',
    rule: 'vedic.transits.over-natal-graha',
  } as const;
  const both = (['maha', 'antar'] as const).map((level) => ({
    startUtc,
    endUtc,
    level,
    lord: 'venus',
  }));
  expect(intersectDasha(c, both)).toMatchObject([
    { levels: ['maha', 'antar'], startUtc, endUtc },
  ]);
  expect(
    intersectDasha({ ...c, startUtc: '2026-01-01T00:00:00.000000001Z' }, both),
  ).toEqual([]);
});
it('allows only coarse levels for approximate time and withholds all three new lists for Dev at Tier C', () => {
  const bounds = ['2001-03-02T00:00:00Z', '2001-03-09T00:00:00Z'] as const;
  const approx = query(...bounds, { timePrecision: '±5 min' });
  expect(approx.dashaLinks.length).toBeGreaterThan(0);
  expect(approx.dashaLinks.every((c) => !c.levels.includes('pratyantar'))).toBe(
    true,
  );
  const dev = query(gold.saturn.start, gold.saturn.end, {
    birthInstantUtc: '1995-01-05T06:30:00Z',
    timePrecision: 'unknown',
    latitude: 13.08,
    longitude: 80.27,
  });
  expect(dev).toMatchObject({ natalLinks: [], dashaLinks: [], kakshya: [] });
});
it('projects approved area text in each required language, with raw BAV copy only for a positive bit', () => {
  const result = query('2001-03-02T00:00:00Z', '2001-03-09T00:00:00Z');
  const positive = query(gold.saturn.start, gold.saturn.end);
  const ids = new Set([
    'vedic.transits.over-dasha-lord',
    'vedic.transits.over-natal-graha',
  ]);
  const raw = new Set(['vedic.transits.raw-bav-kakshya']);
  for (const locale of ['en', 'kn', 'hi'] as const) {
    expect(
      projectVedicTransitAreas(result, locale, new Set())[0].user_text,
    ).toEqual([]);
    const text = projectVedicTransitAreas(result, locale, ids)[0].user_text;
    expect(text).toHaveLength(2);
    expect(JSON.stringify(text)).not.toMatch(
      /kakshya|saturn|jupiter|lord|vedic\.|\d/i,
    );
    expect(
      projectVedicTransitAreas(positive, locale, raw)[0].user_text,
    ).toHaveLength(1);
    expect(
      projectVedicTransitAreas(
        {
          ...positive,
          kakshya: positive.kakshya.filter((k) => !k.contributorMark),
        },
        locale,
        raw,
      )[0].user_text,
    ).toEqual([]);
  }
});
