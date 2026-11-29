import { beforeAll, expect, it } from 'vitest';
import { birthEpoch, localScheduleTime } from '../../packages/core/src';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createVedicTodayEngine,
  projectVedicToday,
  projectVedicTodayWindows,
  type VedicTodayInput,
} from '../../packages/engine-vedic/src';
import { selectBestTime } from '../../packages/engine-vedic/src/vedic-today-windows';
import reference from './vedic-today.json';

const timingCity = {
  latitude: 12.97,
  longitude: 77.59,
  timeZone: 'Asia/Kolkata',
};
const asha: VedicTodayInput = {
  ...timingCity,
  birthInstantUtc: '1992-03-12T00:10:00Z',
  timePrecision: 'known',
  localDate: '2026-01-01',
  timingCity,
};
const jd = (utc: string) => birthEpoch(utc, 'UTC', 'known').jdUt;
let engine: ReturnType<typeof createVedicTodayEngine>;
beforeAll(async () => {
  engine = createVedicTodayEngine(await createSwissEphemeris());
});
it.each(reference.days)(
  'reproduces independently bracketed lunar segments, testimony and sunrise tone for Asha on $date',
  (row) => {
    const day = engine.computeFacts({ ...asha, localDate: row.date });
    expect(day.tomorrow).toBe(row.tomorrow);
    expect(day.bestTime).not.toBeNull();
    const withinSecond = (utc: string, expected: number) =>
      expect(Math.abs(jd(utc) - expected) * 86400).toBeLessThan(1);
    withinSecond(day.bestTime!.startUtc, row.timing.best[0]);
    withinSecond(day.bestTime!.endUtc, row.timing.best[1]);
    expect(day.avoidWindows).toHaveLength(row.timing.avoid.length);
    for (const [name, a, b] of row.timing.avoid) {
      const w = day.avoidWindows.find(
        (v) => v.kind === (name === 'yamaganda' ? 'yama' : name),
      )!;
      withinSecond(w.startUtc, Number(a));
      withinSecond(w.endUtc, Number(b));
    }
    expect(day.good.length).toBeLessThanOrEqual(3);
    expect(day.easy.length).toBeLessThanOrEqual(2);
    expect(new Set([...day.good, ...day.easy]).size).toBe(
      day.good.length + day.easy.length,
    );
    if (day.tithiClass === 'Rikta')
      expect(
        day.good.every((a) => a !== 'starting-work' && a !== 'travel'),
      ).toBe(true);
    expect(day.segments).toHaveLength(row.segments.length);
    expect(
      Math.abs(jd(day.convention.anchorUtc) - row.rise) * 86400,
    ).toBeLessThan(60);
    expect(day.tithi).toBe(row.tithi);
    expect(day.tithiClass).toBe(
      ['Nanda', 'Bhadra', 'Jaya', 'Rikta', 'Purna'][(row.tithi - 1) % 5],
    );
    for (const [i, s] of day.segments.entries()) {
      const r = row.segments[i];
      expect(Math.abs(jd(s.startUtc) - r.start) * 86400).toBeLessThan(1);
      expect(Math.abs(jd(s.endUtc) - r.end) * 86400).toBeLessThan(1);
      expect(s).toMatchObject({
        chandraHouse: r.house,
        moonStar: r.star,
        tara: r.tara,
        sav: r.sav,
        tone: r.tone,
        chandrashtama: r.house === 8,
        reliefs: r.softened ? ['chandra'] : [],
      });
      expect(s.vedha?.blocked ?? false).toBe(r.blocked);
      if (r.blocked) expect(s.chandraDirection).toBe('neutral');
    }
    expect(day.dayTone).toBe(
      row.segments.find((s) => s.start <= row.rise && row.rise < s.end)!.tone,
    );
    expect(day.split).toBe(new Set(row.segments.map((s) => s.tone)).size > 1);
  },
);
it('covers week, sign and star splits, both eighth-house cases, Janma and vedha', () => {
  const all = reference.days.flatMap((d) => d.segments);
  expect(reference.days.slice(0, 7).map((d) => d.date.slice(-2))).toEqual([
    '01',
    '02',
    '03',
    '04',
    '05',
    '06',
    '07',
  ]);
  expect(
    reference.days.some(
      (d) => new Set(d.segments.map((s) => s.house)).size > 1,
    ),
  ).toBe(true);
  expect(
    reference.days.some((d) => new Set(d.segments.map((s) => s.star)).size > 1),
  ).toBe(true);
  expect(
    new Set(all.filter((s) => s.house === 8).map((s) => s.softened)),
  ).toEqual(new Set([true, false]));
  expect(all.some((s) => s.blocked)).toBe(true);
  expect(all.filter((s) => s.tara === 1).map((s) => s.tone)).toContain(
    'Steady',
  );
});
it('anchors a polar day to local noon and keeps civil-day bounds through DST', () => {
  const polar = engine.computeFacts({
    ...asha,
    localDate: '2026-12-21',
    timingCity: { latitude: 69.65, longitude: 18.96, timeZone: 'Europe/Oslo' },
  });
  expect(polar.vara).toBeNull();
  expect(polar.convention.anchor).toBe('local-noon');
  expect(
    localScheduleTime(polar.convention.anchorUtc, 'Europe/Oslo'),
  ).toContain('T12:00:00');
  const dst = engine.computeFacts({
    ...asha,
    localDate: '2026-03-08',
    timingCity: {
      latitude: 34.05,
      longitude: -118.24,
      timeZone: 'America/Los_Angeles',
    },
  });
  expect(
    (jd(dst.segments.at(-1)!.endUtc) - jd(dst.segments[0].startUtc)) * 24,
  ).toBeCloseTo(23);
});
it('applies the tier and stability gates independently for Asha and Dev', () => {
  const b = engine.computeFacts({ ...asha, timePrecision: '±5 min' });
  expect(b.convention.tier).toBe('B');
  expect(b.sav).toBeGreaterThan(0);
  const dev = engine.computeFacts({
    ...asha,
    latitude: 13.08,
    longitude: 80.27,
    birthInstantUtc: '1995-01-05T06:30:00Z',
    timePrecision: 'unknown',
  });
  expect(dev.convention.tier).toBe('C');
  for (const s of dev.segments)
    expect(s).toMatchObject({
      sav: null,
      moonOverNatal: null,
      antarFocus: null,
      tara: null,
    });
  expect(dev.tithiClass).toBe(b.tithiClass);
});
it.each(['en', 'kn', 'hi'] as const)(
  'projects local changes and rotating catalogue copy in %s with only approved readings',
  (locale) => {
    const row = reference.days.find((d) => d.segments.some((s) => s.softened))!;
    const result = engine.computeFacts({ ...asha, localDate: row.date });
    const idx = result.segments.findIndex((s) => s.reliefs.includes('chandra'));
    const approved = new Set(result.segments[idx].ruleIds);
    const view = projectVedicToday(result, locale, approved);
    expect(view.segments).toHaveLength(result.segments.length);
    expect(Object.keys(view.segments[idx]).sort()).toEqual([
      'startLocal',
      'user_text',
    ]);
    expect(view.segments[idx].startLocal).toMatch(/\+05:30$/);
    expect(view.segments[idx].user_text.length).toBeGreaterThan(1);
    const restricted = projectVedicToday(result, locale, new Set());
    expect(restricted.segments[idx].user_text.length).toBeLessThan(
      view.segments[idx].user_text.length,
    );
    const other = projectVedicToday(result, locale, approved, { variant: 2 });
    expect(other.segments[idx].user_text[0]).not.toBe(
      view.segments[idx].user_text[0],
    );
    expect(() =>
      projectVedicToday(result, locale, approved, { variant: 4 }),
    ).toThrow();
  },
);

it('personalises a Moon segment with Antar ownership and natal occupancy without giving context a vote', () => {
  const focused = engine.computeFacts({ ...asha, localDate: '2026-01-08' });
  expect(focused.antarFocus?.lord).toBe('sun');
  expect(focused.antarFocus?.areas).toEqual(
    expect.arrayContaining(['business', 'love-marriage']),
  );
  expect(focused.moonOverNatal).toEqual(['jupiter']);
  const quiet = engine.computeFacts(asha);
  expect(quiet.antarFocus).toBeNull();
  expect(quiet.moonOverNatal).toEqual(['moon']);
  expect(quiet.evidence[0]).toMatchObject({
    chandra: { tag: 'CLASSICAL' },
    tara: { tag: 'CLASSICAL' },
    sav: { tag: 'MODERN' },
    tone: { tag: 'MODERN/POPULAR' },
  });
});

it('splits at Rahu, retains exactly fifteen minutes and resolves equal lengths by earliest start', () => {
  const span = (a: string, b: string) => ({
    startUtc: '2026-01-01T' + a + 'Z',
    endUtc: '2026-01-01T' + b + 'Z',
  });
  const candidates = [
    { kind: 'amrit', ...span('10:00', '11:00') },
    { kind: 'abhijit', ...span('08:00', '09:00') },
  ];
  const policy = { minimum_minutes: 15, candidates: ['abhijit', 'amrit'] };
  expect(selectBestTime(candidates, [span('08:15', '08:45')], policy)).toEqual(
    span('08:00', '08:15'),
  );
  expect(
    selectBestTime(candidates, [span('08:14:59', '08:45')], policy),
  ).toEqual(span('08:45', '09:00'));
  expect(
    selectBestTime(candidates, [span('08:14:59', '08:45:01')], policy),
  ).toEqual(span('10:00', '11:00'));
});

it('keeps polar-day Vishti and projects only catalogue copy and ranges', () => {
  const polar = engine.computeFacts({
    ...asha,
    localDate: '2026-06-21',
    timingCity: { latitude: 69.65, longitude: 18.96, timeZone: 'Europe/Oslo' },
  });
  expect(polar.bestTime).toBeNull();
  expect(polar.avoidWindows.map((w) => w.kind)).toEqual(['vishti']);
  const regular = engine.computeFacts({ ...asha, localDate: '2026-01-07' });
  for (const locale of ['en', 'kn', 'hi'] as const) {
    for (const variant of [1, 2, 3]) {
      for (const day of [regular, polar]) {
        const view = projectVedicTodayWindows(day, locale, new Set(), {
          variant,
        });
        expect(Object.keys(view).sort()).toEqual([
          'avoidWindows',
          'bestTime',
          'easy',
          'good',
          'noWindow',
          'tomorrow',
        ]);
        expect(view.good.length + view.easy.length).toBeGreaterThan(0);
        for (const text of [...view.good, ...view.easy])
          expect(text).toEqual(expect.any(String));
        expect(
          view.avoidWindows.every(
            (w) => Object.keys(w).sort().join() === 'endUtc,startUtc',
          ),
        ).toBe(true);
        if (day.bestTime) expect(view.noWindow).toBeNull();
        else expect(view.noWindow).toEqual(expect.any(String));
      }
    }
  }
});

it('ranks matched Antar and star activities before tithi and defers matched travel on Rikta', () => {
  const day = (localDate: string) =>
    engine.computeFacts({ ...asha, localDate });
  expect(day('2026-01-08')).toMatchObject({
    good: ['important-talk', 'family-visit'],
    easy: [],
  });
  expect(day('2026-01-12')).toMatchObject({
    tithiClass: 'Rikta',
    good: ['family-visit', 'focused-work'],
    easy: ['travel'],
  });
  expect(day('2026-01-16')).toMatchObject({ tomorrow: 'tomorrow-change' });
});
