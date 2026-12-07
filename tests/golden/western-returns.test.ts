import { beforeAll, expect, it } from 'vitest';
import {
  birthEpoch,
  utcAtJulianDay,
  type WesternEphemerisPort,
} from '../../packages/core/src';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createWesternSolarArcEngine,
  createWesternReturnEngine,
  projectWesternSolarArc,
  projectWesternReturns,
} from '../../packages/engine-western/src';
import natal from './western.json';
import ref from './western-returns.json';

const input = {
  ...natal.charts[0],
  timePrecision: 'exact' as const,
  windowStartUtc: ref.start,
  windowEndUtc: ref.end,
  targetYear: Number(ref.solar.slice(0, 4)),
  returnLocation: ref.location,
};
const arcInput = {
  ...input,
  windowStartUtc: ref.arc.start,
  windowEndUtc: ref.arc.end,
  includeQuincunx: true,
};
let port: Awaited<ReturnType<typeof createSwissEphemeris>>;
beforeAll(async () => {
  port = await createSwissEphemeris();
});
const jd = (s: string) => birthEpoch(s, 'UTC', 'known').jdUt;
const seconds = (a: string, b: string) => Math.abs(jd(a) - jd(b)) * 86400;
it('matches the annual Sun crossing, located angles and all three Mars passes independently', () => {
  const { returns, returnChart } =
    createWesternReturnEngine(port).computeFacts(input).admin;
  expect(returns.map((r) => [r.body, r.direction])).toEqual([
    ['sun', 'direct'],
    ['mars', 'direct'],
    ['mars', 'retrograde'],
    ['mars', 'direct'],
  ]);
  for (const [i, v] of [ref.solar, ...ref.mars].entries())
    expect(seconds(returns[i].instantUtc, v)).toBeLessThan(60);
  expect(returnChart?.asc?.longitude).toBeCloseTo(ref.asc, 4);
  expect(returnChart?.mc?.longitude).toBeCloseTo(ref.mc, 4);
  expect(returnChart?.comparison?.sunHouse).toEqual({
    natal: input.houses.P?.occupied.sun,
    returned: ref.sunHouse,
  });
  expect(returnChart?.comparison?.asc.natal?.longitude).toBeCloseTo(
    input.houses.P!.asc,
    4,
  );
});
it('selects the requested anniversary and casts an unlocated planet-only chart', () => {
  const engine = createWesternReturnEngine(port);
  const { returns, returnChart } = engine.computeFacts({
    ...input,
    targetYear: input.targetYear + 1,
    returnLocation: undefined,
  }).admin;
  expect(returns.find((r) => r.body === 'sun')?.instantUtc.slice(0, 4)).toBe(String(input.targetYear + 1));
  expect(returns.filter((e) => e.body === 'sun')).toHaveLength(1);
  expect(returnChart?.positions.sun.longitude).toBeCloseTo(
    input.positions.sun.longitude,
    6,
  );
  for (const field of ['asc', 'mc', 'cusps', 'houses', 'comparison'])
    expect(returnChart).not.toHaveProperty(field);
  expect(returnChart?.positions.sun).not.toHaveProperty('house');
  expect(
    engine.computeFacts({ ...input, targetYear: input.targetYear + 2 }).admin.returnChart,
  ).toBeNull();
});
it('reproduces the KB solar crossing across tropical zero', () => {
  const r = ref.kbSolar;
  const mock: WesternEphemerisPort = {
    ...port,
    longitude(t, ...args) {
      const p = port.longitude(t, ...args);
      if (args[0] !== 'sun') return p;
      const anchor = t < r.bracket_jd[0] ? ref.kbBirth : r.expected_jd;
      return {
        ...p,
        longitude: (r.natal_sun + t - anchor + 360) % 360,
        speed: 1,
      };
    },
  };
  const got = createWesternReturnEngine(mock).computeFacts({
    ...input,
    birthInstantUtc: utcAtJulianDay(ref.kbBirth),
    targetYear: 2001,
    windowStartUtc: utcAtJulianDay(r.bracket_jd[0]),
    windowEndUtc: utcAtJulianDay(r.bracket_jd[1]),
  }).admin;
  expect(
    Math.abs(
      jd(got.returns.find((e) => e.body === 'sun')!.instantUtc) - r.expected_jd,
    ),
  ).toBeLessThanOrEqual(1e-8);
});
it('dates the directed sextile entry, exact and exit against pyswisseph using only major planet contacts', () => {
  const { convention, contacts } =
    createWesternSolarArcEngine(port).computeFacts(arcInput).admin;
  expect(convention.orb).toEqual({ degrees: 1, source: 'kb' });
  const hit = contacts.find(
    (c) =>
      c.mover === 'sun' &&
      c.target === ref.arc.target &&
      c.orientedAngle === ref.arc.angle,
  )!;
  expect(hit.passes).toHaveLength(1);
  const pass = hit.passes[0];
  for (const [a, b] of [
    [pass.enter!, ref.arc.enter],
    [pass.exact[0], ref.arc.exact],
    [pass.leave!, ref.arc.leave],
  ])
    expect(seconds(a, b)).toBeLessThan(120);
  expect(
    contacts.every(
      (c) =>
        c.aspect !== 'quincunx' &&
        c.mover in input.positions &&
        c.target in input.positions,
    ),
  ).toBe(true);
});
it.each(['unknown', '±5 min'] as const)(
  'withholds returns and directions for Dev with %s time',
  (timePrecision) => {
    const loose = {
      ...input,
      ...natal.charts.find((c) => c.name === 'Dev')!,
      timePrecision,
    };
    expect(
      createWesternReturnEngine(port).computeFacts(loose).admin,
    ).toMatchObject({ returns: [], returnChart: null });
    expect(
      createWesternSolarArcEngine(port).computeFacts(loose).admin.contacts,
    ).toEqual([]);
  },
);
it('rejects reversed or oversized windows and invalid locations', () => {
  for (const engine of [
    createWesternReturnEngine(port),
    createWesternSolarArcEngine(port),
  ]) {
    expect(() =>
      engine.computeFacts({ ...input, windowEndUtc: input.windowStartUtc }),
    ).toThrow(RangeError);
    expect(() =>
      engine.computeFacts({ ...input, windowEndUtc: '2160-01-01T00:00:00Z' }),
    ).toThrow(RangeError);
  }
  expect(() =>
    createWesternReturnEngine(port).computeFacts({
      ...input,
      returnLocation: { longitude: 0, latitude: 100 },
    }),
  ).toThrow(RangeError);
});
it.each(['en', 'kn', 'hi'] as const)(
  'projects only approved %s copy for the applicable technique',
  (locale) => {
    const arcs = createWesternSolarArcEngine(port).computeFacts(arcInput);
    const returns = createWesternReturnEngine(port).computeFacts(input);
    const approved = new Set([
      'western.solar-arc.directed-contact',
      'western.r3-readings.solar-arc',
      'western.returns.solar-return',
      'western.return-readings.sun-cycle',
      'western.return-readings.mars-cycle',
    ]);
    expect(projectWesternSolarArc(arcs, locale, approved)).toEqual({
      user_text: [],
    });
    expect(
      projectWesternSolarArc(arcs, locale, new Set(), { r3Enabled: true }),
    ).toEqual({ user_text: [] });
    expect(
      projectWesternSolarArc(arcs, locale, approved, { r3Enabled: true }),
    ).toEqual({ user_text: [expect.any(String), expect.any(String)] });
    expect(projectWesternReturns(returns, locale, new Set())).toEqual({
      user_text: [],
    });
    expect(projectWesternReturns(returns, locale, approved)).toEqual({
      user_text: Array(5).fill(expect.any(String)),
    });
  },
);
