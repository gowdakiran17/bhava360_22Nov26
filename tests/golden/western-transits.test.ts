import { beforeAll, expect, it } from 'vitest';
import {
  birthEpoch,
  utcAtJulianDay,
  type WesternEphemerisPort,
} from '../../packages/core/src';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createWesternTransitEngine,
  projectWesternTransits,
} from '../../packages/engine-western/src';
import ref from './western-transits.json';

const jd = (iso: string) => birthEpoch(iso, 'UTC', 'known').jdUt;
let port: WesternEphemerisPort;
beforeAll(async () => {
  port = await createSwissEphemeris();
});

it.each(ref.cases)('matches the independent minute scan for $name', (f) => {
  const result = createWesternTransitEngine(port).computeFacts({
    ...f,
    timePrecision: 'known',
  });
  const hit = result.admin.contacts.find(
    (c) =>
      c.mover === 'moon' && c.target === 'sun' && c.aspect === 'conjunction',
  )!;
  expect(hit.inOrb).toBe(true);
  expect(hit.passes).toHaveLength(1);
  const [pass] = hit.passes;
  expect(pass.clipped).toBe(false);
  expect(pass.exact).toHaveLength(1);
  for (const [actual, expected] of [
    [pass.enter!, f.expected.enter],
    [pass.exact[0], f.expected.exact],
    [pass.leave!, f.expected.leave],
  ])
    expect(Math.abs(jd(actual) - jd(expected)) * 86400).toBeLessThanOrEqual(60);
  expect(result.admin.convention.transitOrb).toEqual({
    source: 'kb',
    degrees: 1,
  });
  expect(result.admin.positions.moon.house).toBeGreaterThan(0);
  expect(projectWesternTransits(result, 'en', new Set())).toBeNull();
  for (const locale of ['en', 'kn', 'hi'] as const) {
    const publicView = projectWesternTransits(
      result,
      locale,
      new Set([
        'western.transits.natal-contact-conjunction',
        'western.transits.exact-contact',
      ]),
    )!;
    expect(Object.keys(publicView).sort()).toEqual([
      'localized_tone',
      'user_text',
    ]);
    expect(publicView.user_text).toHaveLength(2);
  }
});
it('keeps only transit positions when Dev’s birth time is unknown', () => {
  const f = ref.cases.find((c) => c.name === 'Dev')!;
  const { admin } = createWesternTransitEngine(port).computeFacts({
    ...f,
    timePrecision: 'unknown',
  });
  expect(admin.contacts).toEqual([]);
  expect(Object.values(admin.positions)).toHaveLength(10);
  for (const p of Object.values(admin.positions)) expect(p.house).toBeNull();
});
const f = ref.cases[0];
const start = jd(f.windowStartUtc);
function synthetic(
  motion: (x: number) => [number, number],
  now = 0.5,
  quincunx = false,
) {
  const stub: WesternEphemerisPort = {
    tropicalHouses: () => null,
    longitude(t, planet) {
      const [longitude, speed] =
        t >= start && planet === 'mercury' ? motion(t - start) : [0, 0];
      return { longitude, speed, flag: 'SEFLG_MOSEPH' };
    },
  };
  return createWesternTransitEngine(stub).computeFacts({
    ...f,
    timePrecision: 'exact',
    includeQuincunx: quincunx,
    windowEndUtc: utcAtJulianDay(start + 1),
    instantUtc: utcAtJulianDay(start + now),
  });
}
it('preserves three exacts and two stations inside one clipped pass across zero Aries', () => {
  const r = synthetic((x) => [
    10 * (x - 0.2) * (x - 0.5) * (x - 0.8),
    10 * (3 * (x - 0.5) ** 2 - 0.09),
  ]);
  const hit = r.admin.contacts.find(
    (c) =>
      c.mover === 'mercury' && c.target === 'sun' && c.aspect === 'conjunction',
  )!;
  expect(hit.state).toBe('exact');
  expect(hit.passes).toHaveLength(1);
  const [pass] = hit.passes;
  expect(pass).toMatchObject({ enter: null, leave: null, clipped: true });
  expect(pass.exact.map((t) => +(jd(t) - start).toFixed(6))).toEqual([
    0.2, 0.5, 0.8,
  ]);
  expect(pass.stations).toHaveLength(2);
  expect(r.admin.positions.mercury.house).toBeNull();
  expect(
    r.admin.contacts.some((c) => c.target === 'asc' || c.target === 'mc'),
  ).toBe(false);
});
it('keeps a zero-duration grazing pass on the negative sextile branch', () => {
  const r = synthetic((x) => [-61 - (x - 0.36) ** 2, -2 * (x - 0.36)]);
  const hit = r.admin.contacts.find(
    (c) =>
      c.mover === 'mercury' && c.target === 'sun' && c.orientedAngle === -60,
  )!;
  expect(hit.inOrb).toBe(false);
  const [pass] = hit.passes;
  expect(pass.enter).toBe(pass.leave);
  expect(pass.stations).toEqual([pass.enter]);
  expect(pass.exact).toEqual([]);
});
it('uses flat orbs, opt-in quincunxes and signed applying/separating states', () => {
  for (const [now, state] of [
    [0.25, 'applying'],
    [0.75, 'separating'],
  ] as const) {
    const motion = (x: number): [number, number] => [149 + 2 * x, 2];
    const r = synthetic(motion, now, true);
    expect(
      r.admin.contacts.find(
        (c) =>
          c.mover === 'mercury' &&
          c.target === 'sun' &&
          c.aspect === 'quincunx',
      ),
    ).toMatchObject({ state, inOrb: true });
    expect(
      synthetic(motion, now).admin.contacts.some(
        (c) => c.aspect === 'quincunx',
      ),
    ).toBe(false);
  }
  expect(
    synthetic(() => [1.01, 0]).admin.contacts.some(
      (c) => c.mover === 'mercury' && c.target === 'sun',
    ),
  ).toBe(false);
});
it('rejects reversed, zero-length and oversized windows', () => {
  for (const span of [-1, 0, 401])
    expect(() =>
      createWesternTransitEngine(port).computeFacts({
        ...f,
        timePrecision: 'exact',
        windowEndUtc: utcAtJulianDay(start + span),
      }),
    ).toThrow(RangeError);
});

it('clips the earlier pass if its exit falls exactly on the window start', () => {
  const r = synthetic((x) => [1 + x, 1]);
  const hit = r.admin.contacts.find(
    (c) =>
      c.mover === 'mercury' && c.target === 'sun' && c.aspect === 'conjunction',
  )!;
  expect(hit.passes).toEqual([
    {
      enter: null,
      leave: utcAtJulianDay(start),
      exact: [],
      stations: [],
      clipped: true,
    },
  ]);
});

it('prefers a KB pair, respects approval and combines only eligible tone votes', () => {
  const result = synthetic(() => [0, 0]);
  const common = {
    inOrb: true,
    passes: [],
    state: 'applying' as const,
    target: 'sun' as const,
  };
  result.admin.contacts = [
    { ...common, mover: 'saturn', aspect: 'square', orientedAngle: 90 },
    { ...common, mover: 'moon', aspect: 'trine', orientedAngle: 120 },
  ];
  const project = (...ids: string[]) =>
    projectWesternTransits(result, 'en', new Set(ids));
  expect(project('western.transits.natal-contact-square')).toBeNull();
  expect(
    project('western.transit-pairs.saturn-sun-tension')?.localized_tone,
  ).toBe('Take care');
  expect(project('western.transits.natal-contact-trine')?.localized_tone).toBe(
    'Supportive',
  );
  expect(
    project(
      'western.transit-pairs.saturn-sun-tension',
      'western.transits.natal-contact-trine',
    )?.localized_tone,
  ).toBe('Steady');
});
