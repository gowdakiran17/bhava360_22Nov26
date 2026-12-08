import { beforeAll, expect, it } from 'vitest';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createVedicDashaWindowEngine,
  projectVedicDashaWindow,
} from '../../packages/engine-vedic/src';
import type { EphemerisPort } from '../../packages/core/src';
import reference from './vedic-dasha-window.json';
import natal from './panchang_dasha.json';
let port: EphemerisPort,
  engine: ReturnType<typeof createVedicDashaWindowEngine>;
beforeAll(async () => {
  port = await createSwissEphemeris();
  engine = createVedicDashaWindowEngine(port);
});
const asha = {
  birthInstantUtc: natal.rows[0].instantUtc,
  timePrecision: 'known' as const,
  timeZone: 'Asia/Kolkata',
  latitude: 12.97,
  longitude: 77.59,
  windowStartUtc: '1999-01-20T08:30:00Z',
  windowEndUtc: '1999-01-20T09:30:00Z',
  viewerTimeZone: 'Asia/Kolkata',
};
it('clips a quiet Asha window to its two edges and reads the three birth lords', () => {
  const result = engine.computeFacts(asha);
  expect(result.periods.map((p) => p.lord)).toEqual(reference.active);
  expect(
    result.periods.every(
      (p) =>
        p.clipped &&
        p.startUtc === asha.windowStartUtc &&
        p.endUtc === asha.windowEndUtc,
    ),
  ).toBe(true);
  expect(result.boundaries).toEqual([]);
  expect(result.focus.jupiter.frame).toBe('lagna');
});
for (const [index, row] of reference.boundaries.entries()) {
  it(
    'matches the independent ' +
      row.level +
      ' change and its nested boundaries',
    () => {
      const window = {
        ...asha,
        windowStartUtc: row.start,
        windowEndUtc: row.end,
      };
      const result = engine.computeFacts(window);
      expect(result.boundaries.map((b) => b.level)).toEqual(
        ['maha', 'antar', 'pratyantar'].slice(index),
      );
      const at = result.boundaries[0].atUtc as string;
      expect(Math.abs(Date.parse(at) - Date.parse(row.at))).toBeLessThan(1000);
      expect(result.boundaries.every((b) => b.atUtc === at)).toBe(true);
      const after = engine.computeFacts({ ...window, windowStartUtc: at });
      const before = engine.computeFacts({ ...window, windowEndUtc: at });
      expect(after.boundaries).toEqual(result.boundaries);
      expect(before.boundaries).toEqual([]);
      for (const b of result.boundaries) {
        expect(
          before.periods.filter((p) => p.level === b.level).map((p) => p.lord),
        ).toEqual([b.fromLord]);
        expect(
          after.periods.filter((p) => p.level === b.level).map((p) => p.lord),
        ).toEqual([b.toLord]);
      }
      if (row.level === 'maha') {
        expect(result.focus.rahu.owned).toEqual([]);
        expect(result.focus.rahu.occupied).toEqual(expect.any(Number));
      }
    },
  );
}
it.each(['Asia/Kolkata', 'America/Los_Angeles'])(
  'uses only agreed viewer months at B (%s)',
  (viewerTimeZone) => {
    const result = engine.computeFacts({
      ...asha,
      timePrecision: 'approximate',
      viewerTimeZone,
      windowStartUtc: '2001-02-01T01:00:00Z',
      windowEndUtc: '2001-04-01T01:00:00Z',
    });
    expect(result.tier).toBe('B');
    expect(result.periods.map((p) => p.level)).toEqual([
      'maha',
      'antar',
      'antar',
    ]);
    expect(result.boundaries).toEqual([]);
    const partial = projectVedicDashaWindow(
      result,
      'en',
      new Set(['vedic.dashas-vimshottari.rahu-jupiter-antar']),
    );
    expect(partial.user_text[0]).toMatch(/^2001-(01|02) – …/);
    expect(result.periods[1].endUtc).toBeNull();
    expect(result.periods[2].startUtc).toBeNull();
    expect(result.periods[0].startUtc).toEqual({
      month: viewerTimeZone === 'Asia/Kolkata' ? '2001-02' : '2001-01',
    });
  },
);
it('falls back to Moon for an unstable rising sign and suppresses only nodal ownership', () => {
  // Fix the rising sign on either side of a sign edge; Scorpio is dual-ruled.
  const center = Date.parse(asha.birthInstantUtc) / 86400000 + 2440587.5;
  const custom = createVedicDashaWindowEngine({
    ...port,
    ascendant: (at) => (at < center ? 29 : 31),
    longitude: (at, body, mode) =>
      body === 'mars'
        ? { ...port.longitude(at, body, mode), longitude: 220 }
        : body === 'moon'
          ? { ...port.longitude(at, body, mode), longitude: 55 }
          : port.longitude(at, body, mode),
  });
  const r = custom.computeFacts({ ...asha, timePrecision: 'approximate' });
  expect(r.focus.mars.frame).toBe('moon');
  // In this synthetic edge case Mars occupies Scorpio, so its co-lord wins.
  expect(r.focus.mars.owned).toContain(12); // Aries from Taurus
  expect(r.focus.mars.owned).not.toContain(7); // Scorpio resolves to Ketu
});
it('withholds an unstable lunar seed for Dev and preserves stable Moon-frame names at C', () => {
  const dev = natal.rows.find((r) => r.label === 'Dev')!;
  expect(
    engine.computeFacts({
      ...asha,
      birthInstantUtc: dev.instantUtc,
      latitude: dev.latitude,
      longitude: dev.longitude,
      timePrecision: 'unknown',
    }),
  ).toMatchObject({
    tier: 'C',
    timeline: null,
    withheld: 'moon-star-unstable',
    periods: [],
    boundaries: [],
    focus: {},
  });
  const result = engine.computeFacts({ ...asha, timePrecision: '±1 h' });
  expect(result.tier).toBe('C');
  expect(result.periods.map((p) => p.level)).toEqual(['maha', 'antar']);
  expect(result.focus.jupiter.frame).toBe('moon');
});
it('requires approval for each text and its area labels in all required locales', () => {
  const result = engine.computeFacts(asha);
  const approved = new Set([
    'vedic.dashas-vimshottari.rahu-maha',
    'vedic.dashas-vimshottari.rahu-jupiter-antar',
    'vedic.dashas-vimshottari.pratyantar-jupiter',
  ]);
  for (const locale of ['en', 'kn', 'hi'] as const) {
    expect(projectVedicDashaWindow(result, locale, new Set())).toEqual({
      areas: [],
      user_text: [],
    });
    const projection = projectVedicDashaWindow(result, locale, approved);
    expect(projection.user_text).toHaveLength(3);
    expect(projection.areas.length).toBeGreaterThan(0);
    expect(projection.user_text.join(' ')).toMatch(
      locale === 'kn' ? /[ಀ-೿]/ : locale === 'hi' ? /[ऀ-ॿ]/ : /may|can/i,
    );
    expect(projection.user_text.every((s) => s.startsWith('1999-01-20'))).toBe(
      true,
    );
    expect(Object.keys(projection)).toEqual(['areas', 'user_text']);
  }
});
it('rejects invalid intervals and zones and stops at the first cycle', () => {
  for (const end of [asha.windowStartUtc, '1994-01-01T00:00:00Z'])
    expect(() => engine.computeFacts({ ...asha, windowEndUtc: end })).toThrow(
      RangeError,
    );
  expect(() =>
    engine.computeFacts({ ...asha, viewerTimeZone: 'Mars/Olympus' }),
  ).toThrow();
  expect(
    engine.computeFacts({
      ...asha,
      windowStartUtc: '2130-01-01T00:00:00Z',
      windowEndUtc: '2130-02-01T00:00:00Z',
    }).periods,
  ).toEqual([]);
});
it('retains a month-level transition when both birth interval endpoints agree', () => {
  // A fixed Moon at a star origin isolates the small change in birth epoch.
  const fixed = createVedicDashaWindowEngine({
    ...port,
    longitude: (at, body, mode) =>
      body === 'moon'
        ? { ...port.longitude(at, body, mode), longitude: 0 }
        : port.longitude(at, body, mode),
  });
  const result = fixed.computeFacts({
    ...asha,
    timePrecision: '±5 min',
    windowStartUtc: '2006-01-01T00:00:00Z',
    windowEndUtc: '2006-01-31T00:00:00Z',
  });
  expect(result.boundaries).toEqual([
    {
      level: 'maha',
      atUtc: { month: '2006-01' },
      fromLord: 'ketu',
      toLord: 'venus',
    },
    {
      level: 'antar',
      atUtc: { month: '2006-01' },
      fromLord: 'mercury',
      toLord: 'venus',
    },
  ]);
});
it('accepts exactly four hundred days and rejects even a nanosecond more', () => {
  const input = { ...asha, windowStartUtc: '2000-01-01T00:00:00Z' };
  expect(
    engine.computeFacts({ ...input, windowEndUtc: '2001-02-04T00:00:00Z' })
      .periods.length,
  ).toBeGreaterThan(0);
  expect(() =>
    engine.computeFacts({
      ...input,
      windowEndUtc: '2001-02-04T00:00:00.000000001Z',
    }),
  ).toThrow(RangeError);
});
