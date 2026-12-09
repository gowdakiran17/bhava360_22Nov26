import { beforeAll, expect, it } from 'vitest';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createVedicWeekEngine,
  projectVedicWeek,
  type VedicTodayInput,
} from '../../packages/engine-vedic/src';
import reference from './vedic-week.json';
import periods from './vedic-dasha-window.json';

const timingCity = {
  latitude: 12.97,
  longitude: 77.59,
  timeZone: 'Asia/Kolkata',
};
const asha: VedicTodayInput = {
  ...timingCity,
  timingCity,
  timePrecision: 'known',
  birthInstantUtc: '1999-01-20T08:30:00Z',
  localDate: '2026-04-12',
};
let engine: ReturnType<typeof createVedicWeekEngine>;
let mercury: ReturnType<typeof engine.computeFacts>;
beforeAll(async () => {
  engine = createVedicWeekEngine(await createSwissEphemeris());
  mercury = engine.computeFacts(asha);
});
it.each(['mercury', 'continuity', 'station'] as const)(
  'matches independent sunrise testimony and dated Swiss events for the %s week',
  (key) => {
    const row = reference[key];
    const result =
      key === 'mercury'
        ? mercury
        : engine.computeFacts({ ...asha, localDate: row.monday });
    expect(result.week.startDate).toBe(row.monday);
    expect(result.days).toHaveLength(7);
    expect(result.fastMovers.map((m) => m.body)).toEqual([
      'sun',
      'mercury',
      'venus',
      'mars',
    ]);
    for (const [i, m] of result.fastMovers.entries()) {
      expect(
        m.days.map(({ body, house, effective }) => ({
          body,
          house,
          effective,
        })),
      ).toEqual(row.daily.map((d) => d[i]));
    }
    expect(
      result.fastMovers
        .flatMap((m) => m.events.map((e) => [e.date, m.body, e.kind]))
        .sort(),
    ).toEqual([...row.events].sort());
    if (row.firstChange)
      expect(result.headline).toMatchObject({
        kind: 'movement',
        date: row.firstChange[0],
        body: row.firstChange[1],
      });
    else expect(result.headline.kind).toBe('continuity');
    expect(result.highlights.length).toBeLessThanOrEqual(5);
    expect(result.highlights.map((h) => h.date)).toEqual(
      result.highlights.map((h) => h.date).sort(),
    );
    expect(result.addBirthTime).toBe(false);
  },
);
it('keeps Monday and Sunday inclusive and ranks two dates for the active Antar focus', () => {
  expect(mercury.week.endDate).toBe(asha.localDate);
  expect(mercury.days.map((d) => d.date)).toEqual(
    Array.from({ length: 7 }, (_, i) => '2026-04-' + String(6 + i).padStart(2, '0')),
  );
  expect(mercury.days.some((d) => d.split)).toBe(true);
  expect(mercury.bestDays).toEqual([
    { date: '2026-04-07', area: 'travel-relocation', tone: 'Supportive' },
    { date: '2026-04-10', area: 'travel-relocation', tone: 'Supportive' },
  ]);
  expect(mercury.goGentlyDay).toBe('2026-04-06');
});
it('uses a dated Antar transition ahead of transits, with the local date', () => {
  const at = periods.boundaries.find((b) => b.level === 'antar')!.at;
  const r = engine.computeFacts({ ...asha, localDate: at.slice(0, 10) });
  expect(r.headline).toMatchObject({ kind: 'period', date: '2001-03-05' });
  expect(r.headline.ruleIds[0]).toMatch(
    /^vedic\.dashas-vimshottari\..+-antar$/,
  );
  expect(
    r.highlights.some((h) => h.kind === 'antar' && h.date === '2001-03-05'),
  ).toBe(true);
});
it('chooses a sunrise Take care day and excludes that day from the best dates', () => {
  const r = engine.computeFacts({ ...asha, localDate: '2027-01-06' });
  expect(r.goGentlyDay).toBe('2027-01-06');
  expect(r.days.find((d) => d.date === r.goGentlyDay)?.dayTone).toBe(
    'Take care',
  );
  expect(
    r.bestDays.every((d) => d.date !== r.goGentlyDay),
  ).toBe(true);
});
it('keeps Dev’s Moon frame and marks the missing time while withholding SAV and Lagna', () => {
  const dev = engine.computeFacts({
    ...asha,
    birthInstantUtc: '1995-01-05T06:30:00Z',
    latitude: 13.08,
    longitude: 80.27,
    timePrecision: 'unknown',
  });
  expect(dev.addBirthTime).toBe(true);
  expect(dev.days).toHaveLength(7);
  expect(
    dev.days
      .flatMap((d) => d.segments)
      .every((s) => s.sav === null && s.antarFocus === null),
  ).toBe(true);
  expect(dev.bestDays.every((d) => d.area === null)).toBe(true);
  expect(dev.convention.reference).toBe('moon');
  expect(
    dev.fastMovers.every((m) => m.days.every((d) => d.house !== null)),
  ).toBe(true);
});
it.each(['en', 'kn', 'hi'] as const)(
  'projects only weekly copy, localised tones, dates and approved readings in %s',
  (locale) => {
    const hidden = projectVedicWeek(mercury, locale, new Set());
    const shown = projectVedicWeek(
      mercury,
      locale,
      new Set(mercury.headline.ruleIds),
      { variant: 2 },
    );
    expect(hidden.headline.user_text).toHaveLength(1);
    expect(shown.headline.user_text).toHaveLength(2);
    expect(shown.days[0].user_text[0]).not.toBe(hidden.days[0].user_text[0]);
    expect(shown.days[0].tone).toEqual(expect.any(String));
    expect(JSON.stringify(shown)).not.toMatch(
      /ruleId|vedic\.|vedha|taraDirection|chandrashtama|\bscore\b/i,
    );
  },
);
