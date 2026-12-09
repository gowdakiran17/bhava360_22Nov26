import { beforeAll, expect, it } from 'vitest';
import { birthEpoch, type EphemerisPort } from '../../packages/core/src';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createVedicEngine,
  projectGochara,
} from '../../packages/engine-vedic/src';
import { transitWindows } from '../../packages/engine-vedic/src/transit-windows';
import { vedhaAt } from '../../packages/engine-vedic/src/gochara';
import { loadCatalogue } from '../../packages/engine-vedic/src/catalogue';
import ref from './gochara.json';
import fixtures from './jaimini.json';
const kb = loadCatalogue();
let port: EphemerisPort, engine: ReturnType<typeof createVedicEngine>;
beforeAll(async () => {
  port = await createSwissEphemeris();
  engine = createVedicEngine(port);
});
const base = {
  ...fixtures.rows[0],
  timePrecision: 'exact' as const,
  startUtc: '2020-01-01T00:00:00Z',
  endUtc: '2020-01-02T00:00:00Z',
};
const jd = (s: string) => birthEpoch(s, 'UTC', 'known').jdUt;
it('matches every independent Saturn crossing in 2020–2040, including backward and forward returns', () => {
  const windows = transitWindows(port, 'saturn', ref.start, ref.end);
  expect(windows.length).toBe(ref.saturn.length);
  for (const [i, w] of windows.entries()) {
    expect(w.cell % 12).toBe(ref.saturn[i][1]);
    expect(Math.abs(w.start - ref.saturn[i][0]) * 86400).toBeLessThan(2);
    expect(w.end).toBe(windows[i + 1]?.start ?? ref.end);
  }
  expect(windows.slice(2, 5).map((w) => w.reentry)).toEqual([
    false,
    true,
    true,
  ]);
});
it('finds a brief retrograde excursion straddling a station inside a single bracket', () => {
  const fake = {
    ...port,
    longitude: (t: number) => ({
      longitude: 30.01 - (t - 2) ** 2,
      speed: -2 * (t - 2),
      flag: 'SEFLG_MOSEPH' as const,
    }),
  };
  const windows = transitWindows(fake, 'mercury', 0, 4);
  expect(windows.map((w) => w.cell)).toEqual([0, 1, 0]);
  expect(windows[1].start).toBeCloseTo(1.9);
  expect(windows[1].end).toBeCloseTo(2.1);
});
it('uses Asha’s unreduced BAV and the current kakshya contributor', () => {
  const facts = engine.computeGochara(base);
  expect(facts.admin.rows).toHaveLength(9);
  for (const row of facts.admin.rows) {
    expect(row.support).toEqual(
      ref.ashaBav[row.body as keyof typeof ref.ashaBav] ?? null,
    );
    expect(row.moonHouse).toBe(row.windows[0].moonHouse);
    expect(row.lagnaHouse).toBe(row.windows[0].lagnaHouse);
  }
  const approved = new Set(
    facts.admin.rows.map(
      (r) => 'vedic.transits.' + r.body + '-moon-house-' + r.moonHouse,
    ),
  );
  for (const locale of ['en', 'kn', 'hi'] as const) {
    const copy = projectGochara(facts, approved, locale);
    expect(copy.length).toBeGreaterThan(0);
    expect(copy.every((row) => Object.keys(row).join() === 'text')).toBe(true);
  }
  expect(projectGochara(facts, new Set(), 'en')).toEqual([]);
});
it('returns complete sign and degree episodes even for a short request inside the middle phase', () => {
  const input = {
    ...base,
    startUtc: '2024-09-01T00:00:00Z',
    endUtc: '2024-09-02T00:00:00Z',
  };
  for (const [profile, oracle, first, middle, last] of [
    ['sign-ingress-v1', ref.saturn, 1, 4, 8],
    ['saturn-degree-phase', ref.ashaDegree, 1, 6, 8],
  ] as const) {
    const facts = engine.computeGochara({ ...input, saturn: profile }).admin
      .saturn!;
    const segment = facts.segments.find((s) => s.phase === 'middle')!;
    expect(facts.rule).toBe(profile === 'saturn-degree-phase' ? 'vedic.transits.saturn-degree-phase' : undefined);
    expect(segment.reentry).toBe(true);
    for (const [utc, expected] of [
      [segment.startUtc, middle],
      [segment.endUtc, middle + 1],
      [facts.episodes[0].startUtc, first],
      [facts.episodes[0].endUtc, last],
    ] as const)
      expect(Math.abs(jd(utc) - oracle[expected][0]) * 86400).toBeLessThan(2);
  }
});
it('labels both Dhaiya houses and distinguishes the Kantaka alternative', () => {
  for (const [year, label, kantaka] of [
    ['2010-01', 'ashtama', false],
    ['2000-07', 'ardhashtama', true],
  ] as const) {
    const input = {
      ...base,
      startUtc: year + '-01T00:00:00Z',
      endUtc: year + '-02T00:00:00Z',
      saturn: 'kantaka-kendras' as const,
    };
    const saturn = engine.computeGochara(input).admin.saturn!;
    expect(saturn.rule).toBe('vedic.transits.kantaka-kendras');
    expect(saturn.segments[0]).toMatchObject({ dhaiya: label, kantaka });
  }
});
it('filters each exempt occupant independently, and inverts the pair for Vipareeta', () => {
  const houses = {
    sun: 3,
    saturn: 9,
    moon: 1,
    mercury: 5,
    venus: 2,
    mars: 2,
    jupiter: 2,
    rahu: 9,
    ketu: 5,
  };
  expect(vedhaAt(kb, 'sun', houses, false)?.blocked).toBe(false);
  expect(vedhaAt(kb, 'moon', houses, false)?.blocked).toBe(false);
  expect(vedhaAt(kb, 'sun', { ...houses, mars: 9 }, false)).toMatchObject({
    blocked: true,
    occupants: ['mars'],
  });
  expect(
    vedhaAt(kb, 'sun', { ...houses, sun: 9, mars: 3 }, true),
  ).toMatchObject({ blocked: false, relieved: true, pairedHouse: 3, rule: 'vedic.transits.vipareeta-vedha' });
  expect(vedhaAt(kb, 'rahu', houses, false)).toBeNull();
});
it('withholds unstable origins independently for Dev and a Moon sign crossing', () => {
  const input = {
    ...base,
    ...fixtures.rows[4],
    timePrecision: 'unknown' as const,
  };
  const facts = engine.computeGochara(input).admin;
  expect(
    facts.rows.every(
      (r) =>
        r.lagnaHouse === null && r.support === null && r.moonHouse !== null,
    ),
  ).toBe(true);
  const fake = {
    ...port,
    longitude: (...args: Parameters<EphemerisPort['longitude']>) => {
      const p = port.longitude(...args);
      if (args[1] === 'moon' && args[0] < jd(input.birthInstantUtc))
        return { ...p, longitude: 0 };
      return p;
    },
  };
  const unknown = createVedicEngine(fake).computeGochara(input).admin;
  expect(unknown.saturn).toBeNull();
  expect(
    unknown.rows.every((r) => r.moonHouse === null && r.vedha === null),
  ).toBe(true);
});

it('preserves re-entry in a narrow query and selects the alternate Moon contributor table', () => {
  const input = {
    ...base,
    startUtc: '2024-09-01T00:00:00Z',
    endUtc: '2024-09-02T00:00:00Z',
  };
  expect(
    engine.computeGochara(input).admin.rows.find((r) => r.body === 'saturn')
      ?.windows[0].reentry,
  ).toBe(true);
  // Move only the snapshot Moon to Asha's ninth sign from her natal Moon.
  const t0 = jd(base.startUtc);
  const fake = {
    ...port,
    longitude: (...args: Parameters<EphemerisPort['longitude']>) => {
      const p = port.longitude(...args);
      return args[0] >= t0 && args[1] === 'moon'
        ? { ...p, longitude: 180 + 6 * 3.75 }
        : p;
    },
  };
  const engineWithMoon = createVedicEngine(fake);
  const moon = (bav: 'pvr-table-20' | 'bphs-seven-graha-337') =>
    engineWithMoon
      .computeGochara({ ...base, bav })
      .admin.rows.find((r) => r.body === 'moon')!.support!;
  expect(moon('bphs-seven-graha-337')).toMatchObject({
    index: 6,
    lord: 'moon',
    contributorBit: false,
  });
  expect(moon('pvr-table-20')).toMatchObject({
    index: 6,
    lord: 'moon',
    contributorBit: true,
  });
});
