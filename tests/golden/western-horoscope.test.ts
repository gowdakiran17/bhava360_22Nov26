import { beforeAll, expect, it } from 'vitest';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createWesternEngine,
  createWesternReturnEngine,
  createWesternHoroscopeEngine,
  projectWesternHoroscope,
  projectWesternPoints,
  projectWesternReturns,
  type HoroscopeInput,
} from '../../packages/engine-western/src';
import { itemId } from '../../packages/engine-western/src/horoscope';
import natal from './western.json';
import golden from './western-horoscope.json';
let port: Awaited<ReturnType<typeof createSwissEphemeris>>;
beforeAll(async () => {
  port = await createSwissEphemeris();
});
const input: HoroscopeInput = {
  ...natal.charts[0],
  timePrecision: 'known',
  localDate: '2025-03-09',
  viewerTimeZone: 'Asia/Kolkata',
  period: 'day',
};
it.each(golden.cases)(
  'matches independent exact passes for $period in $viewerTimeZone',
  (row) => {
    const r = createWesternHoroscopeEngine(port).computeFacts({
      ...input,
      ...row,
      period: row.period as HoroscopeInput['period'],
    }).admin;
    expect(
      Object.fromEntries(
        r.items.map((i) => [[i.mover, i.target, i.aspect].join('/'), i.dates]),
      ),
    ).toEqual(row.contacts);
    expect(r.items.map((i) => i.dates[0] + itemId(i))).toEqual(
      r.items.map((i) => i.dates[0] + itemId(i)).sort(),
    );
    if (row.period === 'month') {
      expect(
        Object.fromEntries(
          r
            .series!.filter((s) => s.peakUtc.length)
            .map((s) => [
              [s.mover, s.target, s.aspect].join('/'),
              s.peakLocalDates,
            ]),
        ),
      ).toEqual(row.seriesPeaks);
      expect(
        r.series?.find((i) => i.mover === 'saturn' && i.target === 'sun')
          ?.ruleIds,
      ).toContain('western.transit-pairs.saturn-sun-conjunction');
    }
    if (row.period === 'day')
      expect(
        r.items.every(
          (i) =>
            i.mover !== 'moon' ||
            i.readingId ===
              `western.transit-pairs.moon-${i.target}-${i.aspect === 'trine' ? 'harmonious' : 'tension'}`,
        ),
      ).toBe(true);
  },
);
it('distinguishes an empty period from an unknown birth time and validates civil inputs', () => {
  const engine = createWesternHoroscopeEngine(port);
  const facts = engine.computeFacts({ ...input, timePrecision: 'approximate' });
  expect(facts.admin).toMatchObject({
    items: [],
    withheld: 'no-eligible-contact',
  });
  expect(
    projectWesternHoroscope(
      facts,
      'en',
      new Set(['western.labels.no-eligible-contact']),
    ),
  ).toEqual({
    localized_tone: null,
    items: [{ localDate: input.localDate, user_text: expect.any(String) }],
  });
  expect(() =>
    engine.computeFacts({ ...input, localDate: '2025-02-29' }),
  ).toThrow();
  expect(() =>
    engine.computeFacts({ ...input, viewerTimeZone: 'Invalid/Zone' }),
  ).toThrow();
});
it('votes only on approved grouped contacts and resolves natal names through approved labels', () => {
  const result = createWesternHoroscopeEngine(port).computeFacts(input);
  const trine = 'western.transit-pairs.moon-sun-harmonious',
    opp = 'western.transit-pairs.moon-neptune-tension';
  const view = (...ids: string[]) =>
    projectWesternHoroscope(result, 'en', new Set(ids));
  expect(view(trine).localized_tone).toBe('Supportive');
  expect(view(opp).localized_tone).toBe('Take care');
  expect(view(opp, trine).localized_tone).toBe('Steady');
  expect(view().items).toEqual([]);
  expect(
    view(trine, 'western.labels.natal-point-sun').items.some((i) =>
      i.user_text.startsWith('Sun — '),
    ),
  ).toBe(true);
  expect(view(trine).items.some((i) => i.user_text.startsWith('Sun — '))).toBe(
    false,
  );
  const week = createWesternHoroscopeEngine(port).computeFacts({
    ...input,
    period: 'week',
    localDate: '2025-03-11',
  });
  const v = projectWesternHoroscope(
    week,
    'kn',
    new Set([
      'western.transit-pairs.mercury-mercury-conjunction',
      'western.labels.natal-point-mercury',
    ]),
  );
  expect(
    v.items
      .filter((i) => i.user_text.startsWith('ಬುಧ — '))
      .map((i) => i.localDate),
  ).toEqual(['2025-03-14', '2025-03-16']);
});
it.each(['en', 'kn', 'hi'] as const)(
  'uses approved %s notes for unavailable natal points and an unlocated return chart',
  (locale) => {
    const result = createWesternEngine(port).computeFacts({
      ...input,
      timePrecision: 'unknown',
    });
    const notes = new Set([
      'western.labels.point-unavailable-fortune',
      'western.labels.point-unavailable-chiron',
    ]);
    expect(projectWesternPoints(result, locale, notes).user_text).toHaveLength(
      2,
    );
    expect(projectWesternPoints(result, locale, new Set()).user_text).toEqual(
      [],
    );
    const engine = createWesternReturnEngine(port);
    const week = {
      ...input,
      windowStartUtc: '2025-03-11T00:00:00Z',
      windowEndUtc: '2025-03-18T00:00:00Z',
    };
    const label = new Set(['western.labels.return-location-not-given']);
    expect(
      projectWesternReturns(engine.computeFacts(week), locale, label).user_text,
    ).toHaveLength(1);
    expect(
      projectWesternReturns(
        engine.computeFacts({ ...week, returnLocation: input }),
        locale,
        label,
      ).user_text,
    ).toEqual([]);
  },
);
