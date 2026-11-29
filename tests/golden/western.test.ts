import { beforeAll, expect, it } from 'vitest';
import { birthEpoch, type WesternEphemerisPort } from '../../packages/core/src';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createWesternEngine,
  projectWestern,
} from '../../packages/engine-western/src';
import {
  contact,
  houseOf,
  signs,
  validCusps,
  wrap,
  type HouseSystem,
} from '../../packages/engine-western/src/method';
import ref from './western.json';
let port: Awaited<ReturnType<typeof createSwissEphemeris>>,
  engine: ReturnType<typeof createWesternEngine>;
beforeAll(async () => {
  port = await createSwissEphemeris();
  engine = createWesternEngine(port);
});
const base = { ...ref.charts[0], timePrecision: 'exact' as const };
const codes = {
  placidus: 'P',
  koch: 'K',
  equal: 'E',
  'whole-sign': 'W',
} as const;
const delta = (x: number, y: number) => Math.abs(wrap(x - y + 180) - 180);
it.each(ref.charts)(
  'matches independent tropical planets, meridian angles and all four cusp frames for $name',
  (f) => {
    for (const [system, code] of Object.entries(codes)) {
      const r = engine.computeFacts({
        ...f,
        timePrecision: 'known',
        houseSystem: system as HouseSystem,
      }).admin;
      const expected = f.houses[code] ?? f.houses.W,
        failed = f.houses[code] === null;
      expect(r.convention).toMatchObject({
        zodiac: 'tropical',
        ephemerisFlag: 'SEFLG_MOSEPH',
        houses: {
          requested_system: system,
          effective_system: failed ? 'whole-sign' : system,
          fallback_used: failed,
          effective_code: failed ? 'W' : code,
        },
      });
      expect(r.convention.houses.labelKey).toBe(
        failed ? 'whole-sign-used' : undefined,
      );
      if (failed)
        expect(r.convention.houses.admin_label).toBe(
          'Whole sign (' +
            (code === 'K' ? 'Koch' : 'Placidus') +
            ' unavailable)',
        );
      expect(delta(r.asc!.longitude!, expected.asc)).toBeLessThan(0.01);
      expect(delta(r.mc!.longitude!, expected.mc)).toBeLessThan(0.01);
      expect(delta(r.ic!.longitude!, expected.ic)).toBeLessThan(0.01);
      for (let i = 0; i < 12; i++)
        expect(delta(r.cusps![i], expected.cusps[i])).toBeLessThan(1e-6);
      for (const [body, p] of Object.entries(f.positions)) {
        const actual = r.positions[body];
        expect(delta(actual.longitude!, p.longitude)).toBeLessThan(0.002);
        expect(Math.abs(actual.speed! - p.speed)).toBeLessThan(0.0001);
        expect(actual.retrograde).toBe(p.speed < 0);
        expect(actual.sign).toBe(signs[Math.floor(p.longitude / 30)]);
        expect(actual.house).toBe(
          expected.stable_occupied[
            body as keyof typeof expected.stable_occupied
          ],
        );
        expect(actual.convention).toEqual(r.convention);
      }
    }
  },
);
it('uses the reference chart geometry and includes the incoming cusp, including across Aries', () => {
  for (const f of ref.geometry) {
    const whole = Array.from({ length: 12 }, (_, i) =>
      wrap(Math.floor(f.ascendant / 30) * 30 + 30 * i),
    );
    expect(houseOf(f.placidus, f.positions.venus)).toBe(f.venus_house.placidus);
    expect(houseOf(whole, f.positions.venus)).toBe(f.venus_house['whole-sign']);
    expect(
      contact('sun', 'saturn', f.positions.sun, f.positions.saturn)?.aspect ===
        'square',
    ).toBe(f.sun_saturn_square);
    for (let i = 0; i < 12; i++) {
      expect(houseOf(f.placidus, f.placidus[i])).toBe(i + 1);
      expect(houseOf(f.placidus, f.placidus[i] - 1e-6)).toBe(
        ((i + 11) % 12) + 1,
      );
    }
  }
});
it('applies the inclusive natal orb once and handles minor aspects, wrap and exactitudes', () => {
  for (const [name, angle, orb] of [
    ['conjunction', 0, 10],
    ['sextile', 60, 6],
    ['square', 90, 8],
    ['trine', 120, 8],
    ['opposition', 180, 10],
  ] as const) {
    const side = angle === 180 ? -1 : 1;
    const edge = angle + side * orb;
    expect(contact('sun', 'moon', 0, edge)).toMatchObject({
      aspect: name,
      orb,
      deviation: orb,
    });
    expect(contact('sun', 'moon', 0, edge + side * 0.000001)).toBeNull();
    expect(contact('sun', 'moon', 0, edge - side * 0.000001)?.aspect).toBe(
      name,
    );
  }
  expect(contact('asc', 'mc', 358, 2)?.deviation).toBe(4);
  expect(contact('mars', 'venus', 0, 97)?.orb).toBe(7);
  expect(contact('jupiter', 'uranus', 270, 0)?.deviation).toBe(0);
  expect(contact('sun', 'moon', 0, 150)).toBeNull();
  expect(contact('sun', 'moon', 0, 152, true)).toMatchObject({
    aspect: 'quincunx',
    orb: 2,
  });
  expect(contact('sun', 'moon', 0, 152.000001, true)).toBeNull();
});
it('withholds uncertain Dev angles and keeps only stable planet contacts across the entire civil day', () => {
  const dev = ref.charts.find((f) => f.name === 'Dev')!;
  const r = engine.computeFacts({ ...dev, timePrecision: 'unknown' }).admin;
  expect([r.asc, r.mc, r.ic, r.cusps]).toEqual([null, null, null, null]);
  for (const p of Object.values(r.positions)) {
    expect(p.house).toBeNull();
    expect(p.longitude).toBeNull();
  }
  expect(r.positions.sun.sign).toBeTruthy();
  expect(r.aspects.length).toBeGreaterThan(0);
  for (const hit of r.aspects) {
    expect([hit.a, hit.b]).not.toContain('asc');
    expect([hit.a, hit.b]).not.toContain('mc');
    expect(hit.deviation).toBeNull();
  }
});
it('discards invalid or substituted frames and requires a stable rising sign for fallback', () => {
  const jd = birthEpoch(base.birthInstantUtc, base.timeZone, 'known').jdUt;
  const fake: WesternEphemerisPort = {
    ...port,
    tropicalHouses: (t, lat, lon, code) => {
      if (code !== 'W')
        return {
          ...port.tropicalHouses(t, lat, lon, 'W')!,
          cusps: Array(12).fill(10),
        };
      const ascendant = wrap(30 + (t - jd) * 360);
      return {
        ...port.tropicalHouses(t, lat, lon, 'W')!,
        ascendant,
        cusps: Array.from({ length: 12 }, (_, i) =>
          wrap(Math.floor(ascendant / 30) * 30 + i * 30),
        ),
      };
    },
  };
  for (const houseSystem of ['koch', 'placidus'] as const) {
    const r = createWesternEngine(fake).computeFacts({
      ...base,
      houseSystem,
    }).admin;
    expect(r.convention.houses).toMatchObject({
      effective_system: null,
      fallback_used: false,
    });
    expect(r.cusps).toBeNull();
    expect(r.positions.sun.house).toBeNull();
  }
  expect(validCusps([1, 1])).toBe(false);
});
it('detects a station and a brief orb and sign crossing between grid samples', () => {
  const jd = birthEpoch(base.birthInstantUtc, base.timeZone, 'known').jdUt;
  const probe: WesternEphemerisPort = {
    ...port,
    longitude(t, g, frame) {
      if (frame !== 'tropical') throw Error('Unexpected frame');
      const x = (t - jd) * 86400 - 15;
      if (g === 'mercury')
        return {
          longitude: wrap(30.001 - 0.00001 * x * x),
          speed: -0.00002 * x * 86400,
          flag: 'SEFLG_MOSEPH',
        };
      if (g === 'venus')
        return { longitude: 21, speed: 0, flag: 'SEFLG_MOSEPH' };
      return port.longitude(t, g, frame);
    },
  };
  // Mercury briefly exceeds the Mercury–Venus conjunction width of nine degrees.
  const r = createWesternEngine(probe).computeFacts(base).admin;
  expect(r.positions.mercury.sign).toBeNull();
  expect(r.positions.mercury.retrograde).toBeNull();
  expect(r.aspects.some((a) => a.a === 'mercury' && a.b === 'venus')).toBe(
    false,
  );
});
it('selects one aspect per pair, offers quincunx on request and projects approved localized text only', () => {
  const r = engine.computeFacts({ ...base, includeQuincunx: true });
  const rows = r.admin.aspects;
  expect(new Set(rows.map((a) => a.a + '/' + a.b)).size).toBe(rows.length);
  expect(rows.some((a) => a.a === 'asc' || a.b === 'asc')).toBe(true);
  expect(engine.featureFlag).toBe('engine.western');
  expect(projectWestern(r, 'en', new Set())).toBeNull();
  const ids = new Set(['western.natal.sun-' + r.admin.positions.sun.sign]);
  const words = new Set();
  for (const l of ['en', 'kn', 'hi'] as const) {
    const p = projectWestern(r, l, ids)!;
    expect(Object.keys(p).sort()).toEqual(['localized_tone', 'user_text']);
    expect(p.localized_tone).toBeTruthy();
    expect(p.user_text.join(' ')).not.toMatch(/[\p{N}%]/u);
    words.add(p.user_text.join(' '));
  }
  expect(words.size).toBe(3);
  expect(() =>
    engine.computeFacts({ ...base, houseSystem: 'other' as HouseSystem }),
  ).toThrow();
});

it('projects an approved fallback label only for the fallback house frame', () => {
  const f = ref.charts.find((c) => c.name === 'Polar scenario')!;
  const id = 'western.labels.whole-sign-used',
    approved = new Set([id]);
  for (const locale of ['en', 'kn', 'hi'] as const) {
    const label = (key: string, lang: string) =>
      key === id && lang === locale ? 'fixture-' + lang : undefined;
    const fallback = engine.computeFacts({ ...f, timePrecision: 'known' });
    expect(
      projectWestern(fallback, locale, approved, label)?.user_text,
    ).toEqual(['fixture-' + locale]);
    expect(projectWestern(fallback, locale, new Set(), label)).toBeNull();
    const explicit = engine.computeFacts({
      ...f,
      timePrecision: 'known',
      houseSystem: 'whole-sign',
    });
    expect(projectWestern(explicit, locale, approved, label)).toBeNull();
  }
});
