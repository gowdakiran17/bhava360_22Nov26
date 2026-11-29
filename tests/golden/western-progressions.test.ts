import { beforeAll, expect, it } from 'vitest';
import {
  birthEpoch,
  utcAtJulianDay,
  type WesternEphemerisPort,
} from '../../packages/core/src';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createWesternProgressionEngine,
  projectWesternProgressions,
} from '../../packages/engine-western/src';
import { signed } from '../../packages/engine-western/src/transit-solver';
import ref from './western-progressions.json';

const jd = (utc: string) => birthEpoch(utc, 'UTC', 'known').jdUt;
const year = 365.2425;
let port: WesternEphemerisPort;
beforeAll(async () => {
  port = await createSwissEphemeris();
});
const first = { ...ref.cases[0], timePrecision: 'exact' as const };
function closeTime(actual: string, expected: string) {
  expect(Math.abs(jd(actual) - jd(expected)) * 1440).toBeLessThanOrEqual(2);
}

it.each(ref.cases)(
  'matches Moshier progression positions, contact and phase scan for $name',
  (f) => {
    const r = createWesternProgressionEngine(port).computeFacts({
      ...f,
      timePrecision: 'known',
    });
    expect(r.admin.convention.progression).toMatchObject({
      daysPerYear: year,
      orb: { source: 'kb', degrees: 1 },
    });
    expect(Object.keys(r.admin.positions)).toEqual([
      'sun',
      'moon',
      'mercury',
      'venus',
      'mars',
    ]);
    for (const [body, [longitude, speed]] of Object.entries(f.positions)) {
      const p = r.admin.positions[body];
      expect(p.longitude).not.toBeNull();
      expect(Math.abs(signed(p.longitude! - longitude))).toBeLessThanOrEqual(
        0.002,
      );
      expect(p.speed).toBeCloseTo(speed / year, 6);
      expect(p.retrograde).toBe(speed < 0);
    }
    const c = r.admin.contacts.find(
      (c) =>
        c.mover === 'moon' && c.target === 'sun' && c.aspect === 'conjunction',
    )!;
    expect(c).toMatchObject({ state: 'applying', inOrb: true });
    const [pass] = c.passes;
    expect(pass.clipped).toBe(false);
    closeTime(pass.enter!, f.events.enter);
    closeTime(pass.exact[0], f.events.exact);
    closeTime(pass.leave!, f.events.leave);
    expect(r.admin.moonPhase?.index).toBe(f.phase);
    const changes = r.admin.moonPhase!.changes;
    expect(changes.map((c) => c.index)).toEqual(f.changes.map((c) => c.index));
    changes.forEach((c, i) => closeTime(c.instantUtc, f.changes[i].instantUtc));
    expect(r.admin.positions.moon.house).toBeGreaterThan(0);
    expect(
      r.admin.contacts.some((c) => c.target === 'asc' || c.target === 'mc'),
    ).toBe(false);
    expect(projectWesternProgressions(r, 'en', new Set())).toBeNull();
    for (const locale of ['en', 'kn', 'hi'] as const) {
      const view = projectWesternProgressions(
        r,
        locale,
        new Set([
          'western.progressions.secondary-contact-conjunction',
          'western.progressions.progressed-moon',
        ]),
      )!;
      expect(Object.keys(view).sort()).toEqual(['localized_tone', 'user_text']);
      expect(view.user_text).toHaveLength(2);
    }
  },
);
it('withholds contacts, phase dates and lunar facts for unknown-time Dev', () => {
  const f = ref.cases.find((f) => f.name === 'Dev')!;
  const r = createWesternProgressionEngine(port).computeFacts({
    ...f,
    timePrecision: 'unknown',
  }).admin;
  expect(r.contacts).toEqual([]);
  expect(r.moonPhase).toBeNull();
  expect(Object.values(r.positions.moon).every((v) => v === null)).toBe(true);
  expect(r.positions.sun.longitude).toBeNull();
});
it('solves the three exacts of a synthetic loop in life days', () => {
  const birth = jd(first.birthInstantUtc),
    start = birth + 5000;
  const fake: WesternEphemerisPort = {
    tropicalHouses: () => null,
    longitude(t, body) {
      const x = ((t - birth) * year - 5000) / 40;
      if (body === 'mercury' && x >= -0.1)
        return {
          longitude: 10 * (x - 0.2) * (x - 0.5) * (x - 0.8),
          speed: (10 * (3 * (x - 0.5) ** 2 - 0.09) * year) / 40,
          flag: 'SEFLG_MOSEPH',
        };
      return { longitude: 0, speed: 0, flag: 'SEFLG_MOSEPH' };
    },
  };
  const r = createWesternProgressionEngine(fake).computeFacts({
    ...first,
    instantUtc: utcAtJulianDay(start + 10),
    windowStartUtc: utcAtJulianDay(start),
    windowEndUtc: utcAtJulianDay(start + 40),
  }).admin;
  const hit = r.contacts.find(
    (c) =>
      c.mover === 'mercury' && c.target === 'sun' && c.aspect === 'conjunction',
  )!;
  expect(hit.passes).toHaveLength(1);
  const [p] = hit.passes;
  expect(p).toMatchObject({ enter: null, leave: null, clipped: true });
  expect(p.exact.map((t) => Math.round(jd(t) - start))).toEqual([8, 20, 32]);
  expect(p.stations).toHaveLength(2);
  expect(r.positions.moon.house).toBeNull();
});
it('withholds a progressed sign crossing inside the approximate birth interval', () => {
  const birth = jd(first.birthInstantUtc),
    now = jd(first.instantUtc),
    center = birth + (now - birth) / year;
  const stub: WesternEphemerisPort = {
    tropicalHouses: () => null,
    longitude(t, body) {
      return {
        longitude: body === 'mars' ? 30 + t - center : 15,
        speed: body === 'mars' ? 1 : 0,
        flag: 'SEFLG_MOSEPH',
      };
    },
  };
  const r = createWesternProgressionEngine(stub).computeFacts({
    ...first,
    timePrecision: '±15 min',
  }).admin;
  expect(r.positions.mars.sign).toBeNull();
  expect(r.positions.sun.sign).toBe('aries');
  expect(r.positions.sun.longitude).toBeNull();
  expect(r.contacts).toEqual([]);
  expect(r.moonPhase?.changes).toEqual([]);
});
it('rejects pre-birth times and invalid window lengths', () => {
  const start = jd(first.windowStartUtc);
  const before = utcAtJulianDay(jd(first.birthInstantUtc) - 1);
  for (const patch of [
    { instantUtc: before },
    { windowStartUtc: before },
    { windowEndUtc: first.windowStartUtc },
    { windowEndUtc: utcAtJulianDay(start - 1) },
    { windowEndUtc: utcAtJulianDay(start + year * 100 + 1) },
  ])
    expect(() =>
      createWesternProgressionEngine(port).computeFacts({ ...first, ...patch }),
    ).toThrow(RangeError);
});

it('opens and closes at exactly one degree for a personal mover to an outer natal planet', () => {
  const birth = jd(first.birthInstantUtc),
    start = birth + 5000;
  const port: WesternEphemerisPort = {
    tropicalHouses: () => null,
    longitude(t, body) {
      const day = (t - birth) * year - 5000;
      return body === 'venus' && day >= -1
        ? { longitude: -2 + day / 10, speed: year / 10, flag: 'SEFLG_MOSEPH' }
        : { longitude: 0, speed: 0, flag: 'SEFLG_MOSEPH' };
    },
  };
  const r = createWesternProgressionEngine(port).computeFacts({
    ...first,
    instantUtc: utcAtJulianDay(start + 20),
    windowStartUtc: utcAtJulianDay(start),
    windowEndUtc: utcAtJulianDay(start + 40),
  }).admin;
  const p = r.contacts.find(
    (c) =>
      c.mover === 'venus' && c.target === 'pluto' && c.aspect === 'conjunction',
  )!.passes[0];
  expect(jd(p.enter!) - start).toBeCloseTo(10, 5);
  expect(jd(p.leave!) - start).toBeCloseTo(30, 5);
  expect(
    r.contacts.every((c) =>
      ['sun', 'moon', 'mercury', 'venus', 'mars'].includes(c.mover),
    ),
  ).toBe(true);
});
