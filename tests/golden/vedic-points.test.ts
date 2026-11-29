import { beforeAll, expect, it } from 'vitest';
import { birthEpoch, type EphemerisPort } from '../../packages/core/src';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createVedicAvasthaEngine,
  createVedicUpagrahaEngine,
  createVedicSpecialLagnaEngine,
  projectVedicAvasthas,
  createVedicEngine,
  type VedicInput,
} from '../../packages/engine-vedic/src';
import { avasthaStates } from '../../packages/engine-vedic/src/avasthas';
import {
  strengthChart,
  defaults,
  planets,
} from '../../packages/engine-vedic/src/strength-chart';
import { loadCatalogue } from '../../packages/engine-vedic/src/catalogue';
import reference from './vedic-points.json';

let port: EphemerisPort,
  states: ReturnType<typeof createVedicAvasthaEngine>,
  points: ReturnType<typeof createVedicUpagrahaEngine>,
  special: ReturnType<typeof createVedicSpecialLagnaEngine>;
beforeAll(async () => {
  port = await createSwissEphemeris();
  states = createVedicAvasthaEngine(port);
  points = createVedicUpagrahaEngine(port);
  special = createVedicSpecialLagnaEngine(port);
});
const input = (r: (typeof reference.cases)[number]): VedicInput => ({
  birthInstantUtc: r.utc,
  timeZone: 'Asia/Kolkata',
  latitude: r.latitude,
  longitude: r.longitude,
  timePrecision: 'known',
});
it.each(reference.cases)(
  'matches the independent states and points for $label',
  (row) => {
    const q = input(row),
      a = states.computeFacts(q),
      up = points.computeFacts(q),
      sp = special.computeFacts(q);
    expect(Object.keys(a.grahas).sort()).toEqual([...planets].sort());
    for (const g of planets) {
      const actual = a.grahas[g],
        expected = row.states[g];
      expect(
        Object.keys(actual.deeptadi.value)
          .filter((k) => actual.deeptadi.value[k])
          .sort(),
        g,
      ).toEqual(expected.deeptadi);
      expect(actual.jagradadi.value, g).toBe(expected.jagradadi);
      expect(actual.lajjitadi.value, g).toEqual(expected.lajjitadi);
      expect(actual.shayanadi.value, g).toBe(expected.shayanadi);
      expect(actual.baladi.value, g).toBe(expected.baladi);
    }
    for (const key of Object.keys(row.points) as (keyof typeof row.points)[]) {
      const p = up.points[key],
        expected = row.points[key];
      expect(p.visibility).toBe('admin-only');
      if (expected === null) {
        expect(p.longitude).toBeNull();
        continue;
      }
      expect(p.longitude).toBeCloseTo(expected, 3);
      const s = Math.floor(expected / 30) + 1;
      expect(p).toMatchObject({
        sign: s,
        house: row.rising === null ? null : ((s - row.rising + 12) % 12) + 1,
        nakshatra: Math.floor((expected * 3) / 40) + 1,
        pada: (Math.floor((expected * 3) / 10) % 4) + 1,
      });
    }
    for (const key of Object.keys(row.lagnas) as (keyof typeof row.lagnas)[]) {
      const p = sp.lagnas[key],
        expected = row.lagnas[key];
      if (expected === null) expect(p.longitude).toBeNull();
      else expect(p.longitude).toBeCloseTo(expected, 2);
      expect(p.tag).toBe('CLASSICAL');
    }
    expect(sp.lagnas.varnada).toMatchObject({
      sign: row.varnada,
      visibility: 'admin-only',
    });
    expect(sp.lagnas.varnada).not.toHaveProperty('longitude');
  },
);
it('covers every named state, including independent overlapping causes', () => {
  const all = reference.cases.flatMap((r) => Object.values(r.states));
  expect(new Set(all.flatMap((s) => s.deeptadi)).size).toBe(9);
  expect(new Set(all.map((s) => s.jagradadi)).size).toBe(3);
  expect(
    new Set(
      all.flatMap((s) =>
        Object.entries(s.lajjitadi)
          .filter(([, hit]) => hit)
          .map(([k]) => k),
      ),
    ).size,
  ).toBe(6);
  expect(new Set(all.map((s) => s.shayanadi).filter(Boolean)).size).toBe(12);
  expect(new Set(all.map((s) => s.baladi)).size).toBe(5);
  expect(all.some((s) => s.deeptadi.length > 1)).toBe(true);
});
it('withholds timed facts for Dev and when there is no polar sunrise', () => {
  const dev = {
    ...input(reference.cases.find((r) => r.label === 'Dev')!),
    timePrecision: 'unknown' as const,
  };
  const polar = {
    ...dev,
    timePrecision: 'known' as const,
    latitude: 78,
    longitude: 15,
    birthInstantUtc: '2030-06-21T12:00:00Z',
  };
  for (const q of [dev, polar]) {
    const up = points.computeFacts(q),
      sp = special.computeFacts(q),
      av = states.computeFacts(q);
    expect(up.points.gulika.longitude).toBeNull();
    expect(up.points.mandi.longitude).toBeNull();
    expect(up.points.dhuma.longitude).not.toBeNull();
    expect(up.points.dhuma.house).toBeNull();
    expect(Object.values(sp.lagnas).every((p) => p.sign === null)).toBe(true);
    expect(av.grahas.saturn.shayanadi.value).toBeNull();
    expect(av.grahas.saturn.lajjitadi.value.lajjita).toBeNull();
  }
});
it('switches at local sunrise and withholds ambiguous sunrise and Saturn segments', () => {
  const q = {
    ...input(reference.cases[0]),
    birthInstantUtc: '2030-06-01T01:00:00Z',
  };
  const at = birthEpoch(q.birthInstantUtc, q.timeZone, 'known').jdUt;
  const solarPort: EphemerisPort = {
    ...port,
    riseSet: (start, _body, kind) => {
      const base = at + (kind === 'set' ? 0.5 : 0);
      return base + Math.ceil(start - base);
    },
  };
  const e = createVedicSpecialLagnaEngine(solarPort),
    up = createVedicUpagrahaEngine(solarPort);
  expect(e.computeFacts(q).lagnas.hora.longitude).toBeCloseTo(
    port.longitude(at, 'sun', 'lahiri').longitude,
    6,
  );
  const previous = e.computeFacts({
    ...q,
    birthInstantUtc: '2030-06-01T00:59:59Z',
  });
  expect(previous.lagnas.hora.longitude).toBeCloseTo(
    (port.longitude(at - 1, 'sun', 'lahiri').longitude + (24 - 1 / 3600) * 30) %
      360,
    5,
  );
  const loose = { ...q, timePrecision: 'approximate' as const };
  expect(e.computeFacts(loose).lagnas.hora.longitude).toBeNull();
  expect(up.computeFacts(loose).points.gulika.longitude).toBeNull();
  expect(
    up.computeFacts({ ...loose, birthInstantUtc: '2030-06-01T13:00:00Z' })
      .points.mandi.longitude,
  ).toBeNull();
});
it('keeps missing aspect evidence unknown independently of other states', () => {
  const kb = loadCatalogue(),
    c = strengthChart(
      kb,
      createVedicEngine(port).computeFacts(input(reference.cases[0])),
      defaults,
    );
  c.sign.mars = 3;
  c.sign.sun = 3;
  c.sign.saturn = 6;
  c.friendships.mars.saturn = 'shatru';
  const state = avasthaStates(kb, c, 'mars', 5, () => null);
  expect(state.lajjitadi.trishita).toBeNull();
  expect(typeof state.lajjitadi.garvita).toBe('boolean');
});
it('selects only study copy and separately approved Baladi text in each locale', () => {
  const result = states.computeFacts(input(reference.cases[0]));
  for (const locale of ['en', 'kn', 'hi'] as const) {
    expect(projectVedicAvasthas(result, locale)).toEqual([]);
    const study = projectVedicAvasthas(result, locale, { study: true });
    const baladi = projectVedicAvasthas(result, locale, {
      approved: new Set(['vedic.states.baladi']),
    });
    expect(baladi).toHaveLength(1);
    expect(study.length).toBeGreaterThan(1);
    for (const text of [...study, ...baladi])
      expect(text).toMatch(
        { en: /\b(may|can)\b/i, kn: /[\u0c80-\u0cff]/, hi: /[\u0900-\u097f]/ }[
          locale
        ],
      );
    expect(
      projectVedicAvasthas(result, locale, {
        study: true,
        approved: new Set(['vedic.states.baladi']),
      }),
    ).toEqual([...study, ...baladi]);
    expect(
      projectVedicAvasthas(result, locale, {
        approved: new Set(['vedic.avasthas.shayanadi']),
      }),
    ).toEqual([]);
  }
});

it('withholds Lagna-dependent points across an ascendant boundary but retains solar points', () => {
  const q = {
    ...input(reference.cases[1]),
    timePrecision: 'approximate' as const,
  };
  const at = birthEpoch(q.birthInstantUtc, q.timeZone, 'known').jdUt;
  const rotating = { ...port, ascendant: (t: number) => 30 + (t - at) * 100 };
  const special = createVedicSpecialLagnaEngine(rotating).computeFacts(q);
  expect(special.lagnas.indu.sign).toBeNull();
  expect(special.lagnas.varnada.sign).toBeNull();
  const up = createVedicUpagrahaEngine(rotating).computeFacts(q);
  expect(up.points.dhuma.longitude).not.toBeNull();
  expect(up.points.dhuma.house).toBeNull();
  expect(up.points.gulika.longitude).toBeNull();
  const crossing: EphemerisPort = {
    ...port,
    longitude: (t, b, f) =>
      b === 'sun'
        ? { longitude: 30 + t - at, speed: 1, flag: 'SEFLG_MOSEPH' }
        : port.longitude(t, b, f),
  };
  expect(
    createVedicUpagrahaEngine(crossing).computeFacts(q).points.dhuma.longitude,
  ).toBeNull();
});

it('assigns exact Baladi boundaries to the next half-open interval in both sign parities', () => {
  const q = input(reference.cases[0]);
  const lon: Record<string, number> = {
    sun: 0,
    moon: 6,
    mars: 12,
    mercury: 18,
    jupiter: 24,
    venus: 30,
    saturn: 36,
  };
  const fixed: EphemerisPort = {
    ...port,
    longitude: (t, b, f) =>
      Object.hasOwn(lon, b)
        ? { longitude: lon[b], speed: 0, flag: 'SEFLG_MOSEPH' }
        : port.longitude(t, b, f),
  };
  const a = createVedicAvasthaEngine(fixed).computeFacts(q);
  expect(planets.map((g) => a.grahas[g].baladi.value)).toEqual([
    'bala',
    'kumara',
    'yuva',
    'vriddha',
    'mrita',
    'mrita',
    'vriddha',
  ]);
});
