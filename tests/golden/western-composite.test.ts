import { beforeAll, expect, it, vi } from 'vitest';
import { birthEpoch } from '../../packages/core/src';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createWesternCompositeEngine,
  projectWesternComposite,
  type CompositeInput,
} from '../../packages/engine-western/src';
import { method, signs } from '../../packages/engine-western/src/method';
import charts from './western.json';
import ref from './western-composite.json';

const input = (name: string) => ({
  ...charts.charts.find((c) => c.name === name)!,
  timePrecision: 'known' as const,
});
const consent = { a: true, b: true };
const args = { a: input('Asha'), b: input('Ravi'), consent };
let engine: ReturnType<typeof createWesternCompositeEngine>;
beforeAll(async () => {
  engine = createWesternCompositeEngine(await createSwissEphemeris());
});
it.each(ref.pairs)(
  'matches the independent midpoint and aspect scan for $a and $b',
  (f) => {
    const params = {
      a: input(f.a),
      b: input(f.b),
      consent,
      includeQuincunx: true,
    };
    const r = engine.computeFacts(params).admin;
    expect(r.convention.orbs).toMatchObject({
      profile: 'aspects/orbs.yaml#composite',
      source: 'kb',
      provenance: 'Editorial reuse of synastry orbs and adjustments.',
    });
    expect(r.points.map((p) => p.point).sort()).toEqual(
      Object.keys(f.points).sort(),
    );
    for (const p of r.points) {
      const expected = f.points[p.point]!;
      expect(p.longitude).toBeCloseTo(expected.longitude, 3);
      expect(p.sign).toBe(signs[Math.floor(expected.longitude / 30)]);
      expect(p.sourceLongitudes.a).toBeCloseTo(expected.a, 3);
      expect(p.sourceLongitudes.b).toBeCloseTo(expected.b, 3);
    }
    expect(r.aspects).toHaveLength(f.aspects.length);
    for (const [i, [a, b, aspect, deviation, orb]] of f.aspects.entries()) {
      expect(r.aspects[i]).toMatchObject({ a, b, aspect, orb });
      expect(r.aspects[i].deviation).toBeCloseTo(Number(deviation), 3);
    }
    const reverse = engine.computeFacts({
      ...params,
      a: params.b,
      b: params.a,
    }).admin;
    expect(reverse.points).toEqual(
      r.points.map((p) => ({
        ...p,
        sourceLongitudes: { a: p.sourceLongitudes.b, b: p.sourceLongitudes.a },
      })),
    );
    expect(reverse.aspects).toEqual(r.aspects);
    expect(reverse.charts.a).toEqual(r.charts.b);
    expect(reverse.withheld).toEqual(r.withheld);
    expect(
      engine.computeFacts({ ...params, includeQuincunx: false }).admin.aspects,
    ).toEqual(r.aspects.filter((c) => c.aspect !== 'quincunx'));
  },
);

function synthetic(a: number, b: number, other = 10) {
  const birth = birthEpoch(args.a.birthInstantUtc, 'UTC', 'known').jdUt;
  return createWesternCompositeEngine({
    tropicalHouses: () => null,
    longitude: (t, body) => ({
      longitude: body === 'sun' ? (Math.abs(t - birth) < 1 ? a : b) : other,
      speed: 0,
      flag: 'SEFLG_MOSEPH',
    }),
  }).computeFacts({ ...args, includeQuincunx: true }).admin;
}
it('takes the shorter arc across Aries and withholds antipodes on either side', () => {
  expect(
    synthetic(350, 20).points.find((p) => p.point === 'sun'),
  ).toMatchObject({ longitude: 5, sign: 'aries' });
  for (const delta of [0, -1e-9, 1e-9]) {
    const r = synthetic(0, 180 + delta);
    expect(r.withheld).toContainEqual({ point: 'sun', reason: 'antipode' });
    expect(r.points.some((p) => p.point === 'sun')).toBe(false);
    expect(r.aspects.some((p) => p.a === 'sun' || p.b === 'sun')).toBe(false);
  }
  for (const delta of [-2e-9, 2e-9])
    expect(
      synthetic(0, 180 + delta).points.some((p) => p.point === 'sun'),
    ).toBe(true);
});
it('includes the widened composite boundary once for each major and the base width for quincunx', () => {
  for (const [aspect, row] of Object.entries(method().composite.table)) {
    const width = row.orb + (aspect === 'quincunx' ? 0 : 2);
    for (const side of [-1, 1]) {
      function testAt(offset: number) {
        const x = (360 + row.angle + side * (width + offset)) % 360;
        return synthetic(0, 0, x).aspects.find(
          (p) => p.a === 'sun' && p.b === 'moon',
        );
      }
      expect(testAt(0)).toMatchObject({ aspect, orb: width });
      expect(testAt(0.001)?.aspect).not.toBe(aspect);
    }
  }
});
it('requires both explicit consents before calling the port', () => {
  const longitude = vi.fn(),
    tropicalHouses = vi.fn();
  const stub = createWesternCompositeEngine({ longitude, tropicalHouses });
  for (const c of [
    undefined,
    { a: true },
    { b: true },
    { a: false, b: true },
    { a: true, b: 1 },
  ]) {
    expect(() =>
      stub.computeFacts({ ...args, consent: c as CompositeInput['consent'] }),
    ).toThrow('Composite requires consent from both participants');
  }
  expect(longitude).not.toHaveBeenCalled();
  expect(tropicalHouses).not.toHaveBeenCalled();
});
const general = 'western.composite.midpoint',
  r3 = 'western.r3-readings.composite';
it('withholds all points and readings for an unknown-time Dev pair', () => {
  const result = engine.computeFacts({
    ...args,
    b: { ...input('Dev'), timePrecision: 'unknown' },
    r3Enabled: true,
  });
  expect(result.admin.points).toEqual([]);
  expect(result.admin.aspects).toEqual([]);
  expect(result.admin.withheld).toHaveLength(12);
  expect(projectWesternComposite(result, 'en', new Set([general, r3]))).toEqual(
    { user_text: [] },
  );
});
it('projects only approved localized midpoint and enabled R3 text', () => {
  const off = engine.computeFacts(args),
    on = engine.computeFacts({ ...args, r3Enabled: true });
  const distinct = new Set<string>();
  for (const locale of ['en', 'kn', 'hi'] as const) {
    const one = projectWesternComposite(off, locale, new Set([general, r3]));
    expect(Object.keys(one)).toEqual(['user_text']);
    expect(one.user_text).toHaveLength(1);
    distinct.add(one.user_text[0]);
    expect(projectWesternComposite(off, locale, new Set([r3]))).toEqual({
      user_text: [],
    });
    expect(projectWesternComposite(on, locale, new Set())).toEqual({
      user_text: [],
    });
    const extra = projectWesternComposite(on, locale, new Set([r3]));
    expect(extra.user_text).toHaveLength(1);
    expect(projectWesternComposite(on, locale, new Set([general, r3]))).toEqual(
      { user_text: [...one.user_text, ...extra.user_text] },
    );
  }
  expect(distinct.size).toBe(3);
});
