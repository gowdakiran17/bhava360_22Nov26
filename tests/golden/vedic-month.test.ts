import { beforeAll, it, expect } from 'vitest';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createVedicMonthEngine,
  projectVedicMonth,
  type VedicTodayInput,
} from '../../packages/engine-vedic/src';
import { dominantStay } from '../../packages/engine-vedic/src/vedic-month';
import reference from './vedic-month.json';

const city = { latitude: 12.97, longitude: 77.59, timeZone: 'Asia/Kolkata' };
const asha: VedicTodayInput = {
  ...city,
  timingCity: city,
  timePrecision: 'known',
  birthInstantUtc: '1999-01-20T08:30:00Z',
  localDate: '2026-02-12',
};
let engine: ReturnType<typeof createVedicMonthEngine>;
beforeAll(async () => {
  engine = createVedicMonthEngine(await createSwissEphemeris());
});
it.each(reference.months)(
  'reproduces the independent duration vote and sankranti for $date in $zone',
  (r) => {
    const out = engine.computeFacts({
      ...asha,
      localDate: r.date,
      timingCity: { ...city, timeZone: r.zone },
    });
    expect(
      out.houses.map(({ body, house, stance }) => ({ body, house, stance })),
    ).toEqual(r.rows);
    expect(out.tone).toBe(r.tone);
    expect(out.qualifier).toBe(r.qualifier);
    const lines = projectVedicMonth(out, 'en', new Set()).user_text;
    expect(lines).toHaveLength(r.qualifier ? 2 : 1);
    if (r.qualifier) expect(lines[1]).toEqual(expect.any(String));
    expect(
      out.sankranti.map(({ date, kind, body, house }) => ({
        date,
        kind,
        body,
        house,
      })),
    ).toEqual(r.sankranti);
    expect(out.comingUp.length).toBeLessThanOrEqual(3);
    expect(
      out.houses.some(({ intervals }) =>
        intervals.some(
          (s, i) =>
            i > 0 &&
            s.house === intervals[i - 1].house &&
            s.effective !== intervals[i - 1].effective,
        ),
      ),
    ).toBe(r.vedhaChanged);
    const items = out.comingUp.map(({ date, kind, body }) => ({
      date,
      kind,
      body,
    }));
    if (r.date === '2001-03-01') {
      expect(items.map((x) => [x.date, x.kind])).toEqual([
        ['2001-03-05', 'antar'],
        ['2001-03-09', 'retrograde-station'],
        ['2001-03-12', 'ingress'],
      ]);
      expect(out.theme.filter((p) => p.level === 'antar')).toHaveLength(2);
      expect(out.theme.some((p) => p.level === 'pratyantar')).toBe(true);
    }
    expect(items).toEqual(r.comingUp);
  },
);
it('requires strict majorities over elapsed time, including withheld spans in both denominators', () => {
  const a = { start: 0, end: 5, house: 2, effective: 'support' as const };
  expect(dominantStay([a, { ...a, start: 5, end: 10, house: 3 }], 10)).toEqual({
    house: null,
    stance: 'neutral',
  });
  expect(
    dominantStay([a, { ...a, start: 5, end: 10, effective: null }], 10),
  ).toEqual({ house: 2, stance: 'neutral' });
  expect(
    dominantStay([a, { ...a, start: 5, end: 11, house: null }], 11),
  ).toEqual({ house: null, stance: 'neutral' });
  expect(
    dominantStay([a, { ...a, start: 5, end: 9, effective: 'neutral' }], 9),
  ).toEqual({ house: 2, stance: 'support' });
});
it.each([
  [12, 'rising', 'CLASSICAL'],
  [4, 'ardhashtama', 'CLASSICAL'],
  [8, 'ashtama', 'CLASSICAL'],
  [7, 'kantaka', 'MODERN/POPULAR'],
  [10, 'kantaka', 'MODERN/POPULAR'],
] as const)('classifies Saturn in %i without a tone vote', (h, phase, tag) => {
  const out = engine.computeFacts({
    ...asha,
    localDate: reference.saturn[String(h) as keyof typeof reference.saturn],
  });
  expect(out.background[0]).toMatchObject({ saturnHouse: h, phase, tag });
  expect(Object.keys(out.stance).sort()).toEqual([
    'mars',
    'mercury',
    'sun',
    'venus',
  ]);
});
it('keeps Dev’s theme at the allowed resolution and withholds Lagna qualifiers', () => {
  const out = engine.computeFacts({
    ...asha,
    timePrecision: 'unknown',
    birthInstantUtc: '1995-01-05T06:30:00Z',
    latitude: 13.08,
    longitude: 80.27,
  });
  expect(out.addBirthTime).toBe(true);
  expect(
    out.theme.every(
      (p) =>
        p.level === 'antar' &&
        typeof p.startUtc !== 'string' &&
        typeof p.endUtc !== 'string',
    ),
  ).toBe(true);
  expect(
    out.background.every(
      (b) => b.sav === null && b.bav === null && !b.support && !b.timing,
    ),
  ).toBe(true);
  expect(out.comingUp.every((e) => e.kind !== 'antar')).toBe(true);
});
it('projects localised phase variants and only approved natal nuance, without internal fields', () => {
  const r = engine.computeFacts({ ...asha, localDate: reference.saturn['12'] });
  const ids = r.background[0].ruleIds;
  expect(ids).toEqual(['vedic.transits.sade-sati-saturn-demanding']);
  for (const l of ['en', 'kn', 'hi'] as const) {
    const plain = projectVedicMonth(r, l, new Set());
    const allowed = projectVedicMonth(r, l, new Set(ids), { variant: 2 });
    expect(plain.background[0].user_text[0]).not.toBe(
      allowed.background[0].user_text[0],
    );
    expect(allowed.background[0].user_text.length).toBe(
      plain.background[0].user_text.length + 1,
    );
    expect(allowed.user_text.every((s) => typeof s === 'string')).toBe(true);
    expect(JSON.stringify(allowed)).not.toMatch(
      /ruleIds|vedic\.|bindu|vedha|saturnHouse|score/i,
    );
  }
});
