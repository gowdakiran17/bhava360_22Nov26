import { beforeAll, expect, it, vi } from 'vitest';
import type { ClassicalPlanet, EphemerisPort } from '../../packages/core/src';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createVedicEngine,
  projectPrashna,
  type PrashnaInput,
} from '../../packages/engine-vedic/src';
import { loadCatalogue } from '../../packages/engine-vedic/src/catalogue';
import {
  contact,
  questionMotion,
  transferWitness,
  type AspectTable,
} from '../../packages/engine-vedic/src/prashna-aspects';
import { resource } from '../../packages/engine-vedic/src/strength-chart';
import ref from './prashna.json';
const q = resource(loadCatalogue(), 'prashna/questions');
const table: AspectTable = resource(loadCatalogue(), 'tajika/aspects');
let port: EphemerisPort, engine: ReturnType<typeof createVedicEngine>;
beforeAll(async () => {
  port = await createSwissEphemeris();
  engine = createVedicEngine(port);
});
const sample = (r = ref.examples[0]): PrashnaInput => ({
  category:
    r.route.split('travel-').length === 2
      ? 'travel'
      : (r.route as PrashnaInput['category']),
  trip: r.route === 'travel-short' ? 'short' : 'long',
  place: {
    latitude: r.latitude,
    longitude: r.longitude,
    timeZone: 'Asia/Kolkata',
  },
  accepted: { utc: r.utc },
  horizonDays: 7,
});
it('matches independent question charts for all routes, aspect states, actor binding and all four leanings', () => {
  const seen = new Set();
  for (const r of ref.examples) {
    const result = engine.computePrashna(sample(r));
    if (result.status !== 'reading') throw Error(result.status);
    expect(result.admin).toMatchObject({
      verification: 'unverified',
      lagna: r.lagna,
      primary: r.primary,
      lord: r.lord,
      target: r.target,
      leaning: r.leaning,
    });
    expect(
      result.admin.pairs.map((p) => [
        p.actor,
        p.target,
        p.contact?.state ?? null,
      ]),
    ).toEqual(r.pairs);
    expect(result.copy.reviewDate).toBe(r.reviewDate);
    if (r.solved) {
      expect(result.admin.solved).toBeTruthy();
      expect(
        Math.abs(Date.parse(result.admin.solved!) - Date.parse(r.solved)),
      ).toBeLessThan(1000);
    } else expect(result.admin.solved).toBeNull();
    seen.add(result.admin.leaning);
  }
  expect(seen.size).toBe(4);
});
it('renders only approved localized leaning, reasons and local review date', () => {
  const r = ref.examples.find(
    (x) => x.route === 'lost-item' && x.leaning === 'leans-toward',
  )!;
  const result = engine.computePrashna(sample(r));
  if (result.status !== 'reading') throw Error(result.status);
  expect(projectPrashna(result, 'en', new Set())).toBeNull();
  for (const loc of ['en', 'kn', 'hi'] as const) {
    const p = projectPrashna(result, loc, new Set(result.copy.required))!;
    expect(Object.keys(p).sort()).toEqual([
      'leaning',
      'reason_copy',
      'reviewDate',
    ]);
    expect(p).toMatchObject({
      leaning: expect.any(String),
      reason_copy: expect.arrayContaining([expect.any(String)]),
    });
  }
});
it('routes sensitive topics and aliases before chart access or KP dependency checks', () => {
  const longitude = vi.fn(() => {
    throw Error('did not gate intent');
  });
  const gated = createVedicEngine({ ...port, longitude });
  for (const intent of [
    ...Object.keys(q.fixed_intent_aliases),
    ...Object.keys(q.fixed_intent_redirects),
    ...Object.keys(q.intent_overrides),
  ]) {
    const result = gated.computePrashna({
      ...sample(),
      intent,
      method: 'kp-number',
    });
    expect(result.status).toBe('referral');
    expect(Object.keys(projectPrashna(result, 'kn', new Set())!)).toEqual([
      'message',
    ]);
  }
  for (const category of ['health', 'litigation'] as const)
    expect(
      gated.computePrashna({ ...sample(), category, method: 'kerala' }).status,
    ).toBe('referral');
  for (const intent of q.unsupported_intents)
    expect(
      gated.computePrashna({ ...sample(), intent, category: 'lost-item' })
        .status,
    ).toBe('unsupported');
  expect(gated.computePrashna({ ...sample(), method: 'kp-number' })).toEqual({
    status: 'unavailable',
    dependency: 'engine.kp',
  });
  expect(longitude).not.toHaveBeenCalled();
});
it('requires a valid fold or offset in a repeated hour and rejects the spring gap', () => {
  const input = {
    ...sample(),
    place: { latitude: 34, longitude: -118, timeZone: 'America/Los_Angeles' },
  };
  const local = { date: '2026-11-01', time: '01:30' };
  const get = (accepted: PrashnaInput['accepted']) =>
    engine.computePrashna({ ...input, accepted });
  expect(get(local).status).toBe('unresolved');
  for (const [fold, offset, utc] of [
    [0, '-07:00', '08:30'],
    [1, '-08:00', '09:30'],
  ] as const) {
    for (const accepted of [
      { ...local, fold },
      { ...local, offset },
    ]) {
      const r = get(accepted);
      if (r.status !== 'reading') throw Error(r.status);
      expect(r.admin.utc).toContain(utc);
      expect(r.admin.local).toContain(offset);
    }
  }
  expect(get({ ...local, offset: '-04:00' }).status).toBe('unresolved');
  expect(get({ date: '2026-03-08', time: '02:30', fold: 1 }).status).toBe(
    'unresolved',
  );
});
it('separates observed Kerala inputs from standard judgment and consumer copy', () => {
  const input = {
    ...sample(),
    method: 'kerala' as const,
    observedSign: 4,
    heaps: [8, 9, 17],
  };
  expect(engine.computePrashna(input).status).toBe('unavailable');
  const staff = createVedicEngine(port, { audience: 'admin', flags: {} });
  expect(staff.computePrashna(input)).toMatchObject({
    status: 'admin-study',
    admin: { arudha: { sign: 4, lord: 'moon' }, ashtamangala: [8, 1, 1] },
  });
  const noObservation = staff.computePrashna({
    ...input,
    observedSign: 0,
    heaps: [],
  });
  expect(noObservation).toMatchObject({
    admin: { arudha: null, ashtamangala: null },
  });
  expect(projectPrashna(noObservation, 'en', new Set())).toBeNull();
});
function synthetic(
  overrides: Partial<Record<ClassicalPlanet, (t: number) => number[]>> = {},
) {
  const defaults: Record<string, number[]> = {
    moon: [28, 3],
    mars: [31, 1],
    sun: [50, 1],
    mercury: [46, 1],
    venus: [48, 1],
    saturn: [53, 1],
    jupiter: [55, 1],
  };
  const coordinates = (g: ClassicalPlanet, t: number) => {
    const [x, v] = overrides[g]?.(t) ?? [
      defaults[g][0] + defaults[g][1] * t,
      defaults[g][1],
    ];
    return {
      longitude: (x + 360) % 360,
      speed: v,
      flag: 'SEFLG_MOSEPH' as const,
    };
  };
  return {
    pos: Object.fromEntries(
      Object.keys(defaults).map((g) => [
        g,
        coordinates(g as ClassicalPlanet, 0),
      ]),
    ) as Record<ClassicalPlanet, ReturnType<typeof coordinates>>,
    solve: questionMotion(
      { ...port, longitude: (jd, g) => coordinates(g as ClassicalPlanet, jd) },
      0,
      table,
    ),
  };
}
it('solves forward moving rays across ingress and withholds after station, obstruction or horizon', () => {
  const scenarios = [
    { over: {}, expected: 1.5 },
    {
      over: { mars: (t: number) => [29.5 + 2 * t - 2 * t * t, 2 - 4 * t] },
      expected: null,
    },
    { over: { sun: (t: number) => [29 + t, 1] }, expected: null },
  ];
  // A conjunction must start in the same sign; it can perfect in the next.
  for (const s of scenarios) {
    const { pos, solve } = synthetic({
      ...s.over,
      moon: (t) => [28 + 3 * t, 3],
      mars: s.over.mars ?? ((t) => [29.5 + 2 * t, 2]),
    });
    const hit = contact(table, pos, 'moon', 'mars')!;
    expect(hit.state).toBe('applying');
    const t = solve(hit, 3);
    if (s.expected === null) expect(t).toBeNull();
    else {
      expect(t).toBeCloseTo(s.expected, 6);
      expect(solve(hit, 1)).toBeNull();
    }
  }
});
it('uses inclusive mean orbs, keeps separating contacts as background and requires coherent history for transfer', () => {
  const { pos } = synthetic();
  pos.moon = { ...pos.moon, longitude: 10 };
  pos.saturn = { ...pos.saturn, longitude: 20.5 };
  expect(contact(table, pos, 'moon', 'saturn')).toMatchObject({
    state: 'applying',
    orb: 10.5,
  });
  pos.saturn.longitude += 0.00001;
  expect(contact(table, pos, 'moon', 'saturn')).toBeNull();
  pos.saturn.longitude = 9;
  expect(contact(table, pos, 'moon', 'saturn')?.state).toBe('separating');
  // The intermediary has left one principal and is approaching the other.
  Object.assign(pos.sun, { longitude: 8, speed: 1 });
  Object.assign(pos.mars, { longitude: 12, speed: 1 });
  expect(
    transferWitness(table, pos, 'sun', 'mars', 'moon', () => 1, 5, 5),
  ).toBe('nakta');
  expect(
    transferWitness(table, pos, 'sun', 'mars', 'moon', () => null, 5, 5),
  ).toBeNull();
  expect(
    transferWitness(table, pos, 'sun', 'mars', 'moon', () => 1, 5, 0),
  ).toBeNull();
  Object.assign(pos.sun, { longitude: 8, speed: 2 });
  Object.assign(pos.mars, { longitude: 9, speed: 2 });
  pos.moon.speed = 1;
  expect(
    transferWitness(table, pos, 'sun', 'mars', 'moon', () => 1, 5, 5),
  ).toBe('yamaya');
});

it('distinguishes incomplete inputs from complete but inconclusive testimony', () => {
  const input = sample();
  expect(
    engine.computePrashna({ ...input, category: 'travel', trip: undefined }),
  ).toEqual({ status: 'insufficient-evidence' });
  const clockless = createVedicEngine({
    ...port,
    longitude: (jd, body, frame) => ({
      ...port.longitude(jd, body, frame),
      speed: body === 'moon' ? NaN : port.longitude(jd, body, frame).speed,
    }),
  });
  expect(clockless.computePrashna(input)).toEqual({
    status: 'insufficient-evidence',
  });
  expect(engine.computePrashna(input)).toMatchObject({
    status: 'reading',
    admin: { leaning: 'unclear', solved: null },
  });
});
it('verifies the two distinct legs of a translation or collection with sampled motion', () => {
  const translation = synthetic({
    sun: (t) => [8 + t, 1],
    mars: (t) => [12 + t, 1],
    moon: (t) => [10 + 3 * t, 3],
  });
  const collection = synthetic({
    sun: (t) => [8 + 2 * t, 2],
    mars: (t) => [9 + 2 * t, 2],
    moon: (t) => [10 + t, 1],
  });
  const check = (
    series: ReturnType<typeof synthetic>,
    h: number,
    days: number,
  ) =>
    transferWitness(
      table,
      series.pos,
      'sun',
      'mars',
      'moon',
      series.solve,
      days,
      h,
    );
  expect(check(translation, 3, 3)).toBe('nakta');
  expect(check(translation, 0.5, 3)).toBeNull();
  expect(check(collection, 3, 3)).toBe('yamaya');
  expect(check(collection, 3, 1.5)).toBeNull();
});
