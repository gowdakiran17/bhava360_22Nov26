import { readFileSync } from 'node:fs';
import { beforeAll, expect, it, vi } from 'vitest';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createWesternSynastryEngine,
  projectWesternSynastry,
  type SynastryInput,
} from '../../packages/engine-western/src';
import { contact, method } from '../../packages/engine-western/src/method';
import charts from './western.json';
import ref from './western-synastry.json';

const input = (name: string) => ({
  ...charts.charts.find((c) => c.name === name)!,
  timePrecision: 'known' as const,
});
const consent = { a: true, b: true };
let engine: ReturnType<typeof createWesternSynastryEngine>;
beforeAll(async () => {
  engine = createWesternSynastryEngine(await createSwissEphemeris());
});

it.each(ref.pairs)(
  'matches the Moshier cross-chart scan and house overlays for $a and $b',
  (f) => {
    const args = { a: input(f.a), b: input(f.b), consent };
    const r = engine.computeFacts({ ...args, includeQuincunx: true }).admin;
    expect(r.convention.orbs).toMatchObject({
      profile: 'aspects/orbs.yaml#synastry',
      source: 'kb',
      provenance: 'Bhava360 editorial convention',
    });
    const actual = new Map(r.contacts.map((c) => [[c.a, c.b].join('/'), c]));
    expect(r.contacts).toHaveLength(f.contacts.length);
    expect(actual.size).toBe(f.contacts.length);
    for (const [a, b, aspect, deviation, orb] of f.contacts) {
      const c = actual.get([a, b].join('/'))!;
      expect(c.aspect).toBe(aspect);
      expect(c.orb).toBe(orb);
      expect(Math.abs(c.deviation! - Number(deviation))).toBeLessThan(0.002);
    }
    for (const key of ['aInB', 'bInA'] as const) {
      expect(
        Object.fromEntries(r.overlays[key].map((p) => [p.planet, p.house])),
      ).toEqual(f[key]);
    }
    expect(engine.computeFacts(args).admin.contacts).toEqual(
      r.contacts.filter((c) => c.aspect !== 'quincunx'),
    );
    const reverse = engine.computeFacts({
      a: args.b,
      b: args.a,
      consent,
      includeQuincunx: true,
    }).admin;
    expect(reverse.contacts).toHaveLength(actual.size);
    for (const c of reverse.contacts) {
      const direct = actual.get([c.b, c.a].join('/'))!;
      expect(direct.aspect).toBe(c.aspect);
      expect(direct.deviation).toBeCloseTo(c.deviation!, 10);
    }
    expect(reverse.overlays.bInA).toEqual(r.overlays.aInB);
  },
);

it('includes both orb boundaries, taking the larger widening once and only for major aspects', () => {
  const table = method().synastry.table;
  for (const [aspect, { angle, orb }] of Object.entries(table)) {
    const width = orb + (aspect === 'quincunx' ? 0 : 2);
    for (const orientation of [1, -1]) {
      for (const side of [-1, 1]) {
        const hit = (extra: number) =>
          contact(
            'sun',
            'mercury',
            0,
            orientation * (angle + side * (width + extra)),
            true,
            table,
          );
        expect(hit(0)).toMatchObject({ aspect, orb: width });
        expect(hit(-0.001)?.aspect).toBe(aspect);
        expect(hit(0.001)?.aspect).not.toBe(aspect);
      }
    }
  }
  expect(contact('sun', 'moon', 0, 9)).toMatchObject({
    aspect: 'conjunction',
    orb: 10,
  });
  expect(contact('sun', 'moon', 0, 9, false, table)).toBeNull();
});
it('checks both explicit consents before consulting the ephemeris', () => {
  const longitude = vi.fn(),
    tropicalHouses = vi.fn();
  const stub = createWesternSynastryEngine({ longitude, tropicalHouses });
  for (const c of [
    undefined,
    {},
    { a: true },
    { b: true },
    { a: true, b: false },
    { a: 1, b: true },
  ]) {
    expect(() =>
      stub.computeFacts({
        a: input('Asha'),
        b: input('Ravi'),
        consent: c as SynastryInput['consent'],
      }),
    ).toThrow('Synastry requires consent from both participants');
  }
  expect(longitude).not.toHaveBeenCalled();
  expect(tropicalHouses).not.toHaveBeenCalled();
});
it('withholds both overlay directions and approximates cross-contacts for unknown-time Dev', () => {
  const r = engine.computeFacts({
    a: input('Meera'),
    b: { ...input('Dev'), timePrecision: 'unknown' },
    consent,
  });
  expect(r.admin.contacts.length).toBeGreaterThan(0);
  expect(
    r.admin.contacts.every((c) => c.deviation === null && c.approximate),
  ).toBe(true);
  expect(r.admin.overlays).toEqual({ aInB: [], bInA: [] });
  expect(r.admin.charts.a.houses.effective_system).toBe('placidus');
  expect(r.admin.charts.b.houses.effective_system).toBeNull();
  expect(
    projectWesternSynastry(
      r,
      'en',
      new Set(['western.synastry.two-chart-contact']),
    ),
  ).toMatchObject({ user_text: expect.any(Array) });
});

it('selects unordered approved KB readings once in rule-ID order, with text as the only public field', () => {
  const result = engine.computeFacts({
    a: input('Asha'),
    b: input('Ravi'),
    consent,
  });
  const common = {
    angle: 120,
    separation: 120,
    deviation: 0,
    orb: 7,
    aspect: 'trine' as const,
  };
  result.admin.contacts = [
    { ...common, a: 'mc', b: 'mc', owner: { a: 'mc', b: 'mc' } },
    { ...common, a: 'moon', b: 'sun', owner: { a: 'moon', b: 'sun' } },
    { ...common, a: 'sun', b: 'moon', owner: { a: 'sun', b: 'moon' } },
  ];
  const generic = 'western.synastry.two-chart-contact';
  const specific = 'western.synastry-pairs.sun-moon-harmonious';
  const bundle = (path: string) =>
    JSON.parse(
      readFileSync(
        new URL('../../kb/dist-json/public/' + path + '.json', import.meta.url),
        'utf8',
      ),
    );
  const readings = bundle('western').readings;
  for (const locale of ['en', 'kn', 'hi'] as const) {
    const messages = bundle('locales/' + locale).messages;
    const text = (id: string) =>
      messages[readings[method().rules[id].public_key].user_text];
    expect(
      projectWesternSynastry(result, locale, new Set([generic, specific])),
    ).toEqual({ user_text: [text(specific), text(generic)] });
    expect(projectWesternSynastry(result, locale, new Set([specific]))).toEqual(
      { user_text: [text(specific)] },
    );
  }
  result.admin.contacts = result.admin.contacts.slice(1);
  expect(projectWesternSynastry(result, 'en', new Set([generic]))).toEqual({
    user_text: [],
  });
});

it('binds sanitized display-only names to their own planets in an approved caption', () => {
  const r = engine.computeFacts({
    a: input('Asha'),
    b: input('Ravi'),
    consent,
    names: { a: '  As\u0000ha  ', b: 'Ravi'.repeat(12) },
  });
  expect(JSON.stringify(r)).not.toContain('Asha');
  expect(JSON.stringify(r)).not.toContain('Ravi');
  const id = 'western.labels.synastry-pair';
  const template = (k: string) =>
    k === id ? "{a_name}'s {a_planet} and {b_name}'s {b_planet}" : undefined;
  const view = projectWesternSynastry(r, 'en', new Set([id]), template);
  expect(view.user_text.length).toBeGreaterThan(0);
  expect(
    view.user_text.every(
      (s) =>
        s.startsWith("Asha's ") &&
        s.includes(' and ' + 'Ravi'.repeat(10) + "'s "),
    ),
  ).toBe(true);
  expect(
    projectWesternSynastry(r, 'en', new Set(), template).user_text,
  ).toEqual([]);
});
it('adds both unknown partners’ daily arcs to the synastry width', () => {
  const dev = { ...input('Dev'), timePrecision: 'unknown' as const };
  const noon = 2449722; // arbitrary origin for a continuous two-degrees-per-day stub
  const stub = createWesternSynastryEngine({
    tropicalHouses: () => null,
    longitude: (t) => ({
      longitude: (t - noon) * 2,
      speed: 2,
      flag: 'SEFLG_MOSEPH',
    }),
  });
  const r = stub.computeFacts({ a: dev, b: dev, consent });
  const c = r.admin.contacts.find((c) => c.a === 'sun' && c.b === 'venus')!;
  expect(c).toMatchObject({
    owner: { a: 'sun', b: 'venus' },
    deviation: null,
    approximate: true,
  });
  expect(c.orb).toBeCloseTo(6 + 2 + 2 + 2, 6);
});
