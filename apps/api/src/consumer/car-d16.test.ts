import { beforeAll, expect, it } from 'vitest';
import type { EphemerisPort } from '@bhava360/core';
import type { VedicFacts } from '@bhava360/engine-vedic';
import { buildBrands } from './brands';
import { d16Band, d16Dignity, d16Gate, d16NeechaBhanga, d16Sign, evaluateCarD16 } from './car-d16';
import { getSwissEphemeris, getVedicEngine } from './runtime';

const asha = {
  id: 'asha-d16', name: 'Asha', city: 'Bengaluru', latitude: 12.9716, longitude: 77.5946,
  birthInstantUtc: '1999-01-20T08:30:00Z', timeZone: 'Asia/Kolkata', timePrecision: 'known',
} as const;
let engine: Awaited<ReturnType<typeof getVedicEngine>>;
let port: EphemerisPort;
let natal: VedicFacts;
beforeAll(async () => {
  [engine, port] = await Promise.all([getVedicEngine(), getSwissEphemeris()]);
  natal = engine.computeFacts(asha);
});

it.each([
  [0, 1], [1.875 - 0.000001, 1], [1.875, 2],
  [30, 5], [30 + 1.875, 6], [60, 9],
  [60 + 1.875, 10], [60 + 15 * 1.875, 12], [360, 1],
])('maps %s° to D16 sign %s with half-open parts', (longitude, sign) => {
  expect(d16Sign(longitude)).toBe(sign);
});

it('agrees with the engine for all 12 signs and all D16 points in synthetic charts', () => {
  const signs = new Set<number>();
  for (let day = 0; day < 24; day++) {
    const birthInstantUtc = new Date(Date.parse(asha.birthInstantUtc) + day * 691_200_000).toISOString();
    const facts = engine.computeFacts({ ...asha, birthInstantUtc });
    for (const [point, position] of Object.entries(facts.grahas)) {
      signs.add(position.sign);
      expect(d16Sign(position.longitude)).toBe(facts.vargas.D16.positions[point as keyof VedicFacts['grahas']].sign);
    }
    expect(d16Sign(facts.lagna!.longitude)).toBe(facts.vargas.D16.positions.lagna!.sign);
  }
  expect(signs.size).toBe(12);
});

it('shows Asha as Supportive with both core planets stable and only factor 3 dropped', () => {
  expect(d16Gate).toEqual({ coreWindowMin: 5, f3LagnaWindowMin: 2 });
  const { comfort, trace } = evaluateCarD16(natal, asha, port);
  expect(comfort).toMatchObject({
    state: 'shown', band: 'supportive', venusIsFourthLord: false, hiddenReason: null,
    checks: [
      { factor: 1, planet: 'venus', tone: 'good', dignity: 'own' },
      { factor: 2, planet: 'sun', tone: 'good', dignity: 'friendly' },
    ],
    modifier: [{ planet: 'mars', contact: 'venus' }, { planet: 'saturn', contact: 'venus' }],
  });
  expect(natal.vargas.D16.positions).toMatchObject({
    lagna: { sign: 9 }, venus: { sign: 2, unstable: false }, sun: { sign: 4, unstable: false },
  });
  for (let offset = -5; offset < 0; offset += 0.5) {
    expect(d16Sign(port.ascendant(natal.julianDayUt + offset / 1440, asha.latitude, asha.longitude, 'lahiri'))).toBe(8);
  }
  expect(trace).toContain('D16 lagna is unstable. Factor 3 omitted.');
});

it('adds the support-houses check when the real D16 lagna holds at ±2 minutes', () => {
  const facts = engine.computeFacts({ ...asha, birthInstantUtc: '1999-01-20T08:34:00Z' });
  expect(facts.vargas.D16.positions.lagna?.unstable).toBe(true);
  expect(evaluateCarD16(facts, asha, port).comfort?.checks.map(check => check.factor)).toEqual([1, 2, 3]);
});

it('hides unknown-time Dev and approximate Asha and gates each core planet separately', async () => {
  const dev = { ...asha, id: 'dev-d16', name: 'Dev', timePrecision: 'unknown', birthInstantUtc: '1995-01-05T06:30:00Z',
    city: 'Chennai', latitude: 13.0827, longitude: 80.2707 } as const;
  const feed = (profile: Parameters<typeof buildBrands>[0]) => buildBrands(profile, 'cars', 'en', new Set(), true, 'test', null);
  expect((await feed(dev)).feed).toMatchObject({ comfort: null });
  expect(evaluateCarD16(engine.computeFacts(dev), dev, null).comfort).toBeNull();
  expect((await feed({ ...asha, timePrecision: 'approximate' })).feed).toMatchObject({
    comfort: { state: 'hidden', hiddenReason: 'approximate_time' },
  });
  for (const planet of ['venus', 'sun'] as const) {
    const facts = structuredClone(natal);
    facts.vargas.D16.positions[planet].unstable = true;
    expect(evaluateCarD16(facts, asha, port).comfort).toMatchObject({
      state: 'hidden', band: null, checks: [], hiddenReason: 'unstable_core',
    });
  }
});

it.each([
  [{ first: 'good', second: 'good', modifier: true, unrelieved: false }, 'supportive'],
  [{ first: 'strained', second: 'good', modifier: false, unrelieved: false }, 'steady'],
  [{ first: 'strained', second: 'strained', modifier: false, unrelieved: false }, 'take_care'],
  [{ first: 'neutral', second: 'strained', modifier: true, unrelieved: false }, 'take_care'],
  [{ first: 'good', second: 'good', modifier: false, unrelieved: true }, 'steady'],
] as const)('bands two independent core factors as %j → %s', (input, band) => {
  expect(d16Band(input)).toBe(band);
});

it('uses only the two dignity lords in a D1 kendra from the lagna or Moon', () => {
  const facts = structuredClone(natal);
  facts.lagna!.sign = 1;
  facts.grahas.moon.sign = 2;
  facts.grahas.jupiter.sign = 3;
  facts.grahas.mercury.sign = 3;
  expect(d16Dignity('venus', 6, facts).tone).toBe('strained');
  facts.grahas.mercury.sign = 1;
  expect(d16NeechaBhanga('venus', facts)).toBe(true);
  expect(d16Dignity('venus', 6, facts)).toMatchObject({ tone: 'neutral', dignity: 'relieved' });
  facts.grahas.mercury.sign = 3;
  facts.grahas.jupiter.sign = 5;
  expect(d16NeechaBhanga('venus', facts)).toBe(true);
  expect(d16Dignity('venus', 6, facts).tone).toBe('neutral');
});

it('keeps an enemy sign strained after cancelling debilitation', () => {
  const facts = structuredClone(natal);
  facts.grahas.venus.sign = facts.lagna!.sign;
  expect(d16Dignity('sun', 7, facts)).toMatchObject({ tone: 'strained', dignity: 'enemy', cancelled: true, unrelieved: false });
});

it.each([['Cancer', 4, 'mars'], ['Aquarius', 11, 'saturn']] as const)(
  'counts Venus once for %s and implements the support check and modifier boundaries', (_name, sign, modifier) => {
    const facts = structuredClone(natal);
    facts.lagna!.sign = sign;
    const d16 = facts.vargas.D16.positions;
    d16.lagna!.sign = 1;
    d16.mars.sign = 1;
    d16.moon.sign = 4;
    d16.venus.sign = 2;
    d16.saturn.sign = 10;
    const stable = { ascendant: () => 0 };
    const read = (ascendant = stable) => evaluateCarD16(facts, asha, ascendant).comfort;
    expect(read()).toMatchObject({ band: 'supportive', venusIsFourthLord: true, checks: [{ factor: 1 }, { factor: 3, tone: 'good' }] });
    d16.mars.sign = 3;
    expect(read()).toMatchObject({ band: 'steady', checks: [{ factor: 1 }, { factor: 3, tone: 'strained' }] });
    d16.mars.sign = 1;
    d16.moon.sign = 6;
    expect(read()).toMatchObject({ band: 'steady', checks: [{ factor: 1 }, { factor: 3, tone: 'strained' }] });
    expect(read({ ascendant: () => 2 })).toMatchObject({ band: 'supportive', checks: [{ factor: 1 }] });

    // Mars can occupy its own 8th-house sign without straining factor 3.
    d16.moon.sign = 4;
    d16.mars.sign = 8;
    expect(read()).toMatchObject({ band: 'supportive', checks: [{ factor: 1 }, { factor: 3, tone: 'good' }] });
    d16.moon.sign = 6;
    d16.venus.sign = 5;
    expect(read()).toMatchObject({ band: 'steady', modifier: [] });
    d16[modifier].sign = 5;
    expect(read()).toMatchObject({ band: 'take_care', modifier: [{ planet: modifier, contact: 'venus' }] });
    d16[modifier].sign = modifier === 'mars' ? 1 : 10;
    d16.sun.sign = 5;
    d16.rahu.sign = 5;
    d16.ketu.sign = 5;
    expect(read()).toMatchObject({ band: 'steady', modifier: [] });
  },
);

it('distinguishes a modifier on the strained factor from a note on the other planet', () => {
  const facts = structuredClone(natal);
  const d16 = facts.vargas.D16.positions;
  d16.venus.sign = 5; // Venus in Leo is in an enemy sign.
  d16.sun.sign = 4; // Asha’s fourth lord is in the Moon’s friendly sign.
  d16.mars.sign = 4;
  d16.saturn.sign = 10;
  const read = () => evaluateCarD16(facts, asha, port).comfort;
  expect(read()).toMatchObject({ band: 'steady', modifier: [{ planet: 'mars', contact: 'fourth' }] });
  d16.mars.sign = 5;
  expect(read()).toMatchObject({ band: 'take_care', modifier: [{ planet: 'mars', contact: 'venus' }] });
});

it('shares the person-level reading across brand endpoints without changing any brand bands', async () => {
  const feed = (profile: Parameters<typeof buildBrands>[0], brand?: string) =>
    buildBrands(profile, 'cars', 'en', new Set(), true, 'test', null, undefined, undefined, { brand });
  const list = (await feed(asha)).feed!;
  const detail = (await feed(asha, 'maruti')).feed!;
  const hidden = (await feed({ ...asha, timePrecision: 'approximate' }, 'maruti')).feed!;
  expect(detail).toMatchObject({ comfort: 'comfort' in list ? list.comfort : undefined });
  expect(detail.rows).toEqual(hidden.rows);
  expect(detail.detail).toEqual(hidden.detail);
  expect(JSON.stringify('comfort' in detail && detail.comfort)).not.toMatch(/"(sign|part|longitude|degree|trace|unstable)"|Scorpio|Taurus|Sagittarius/);
});

it('keeps the seeded 600-birth Take care rate at or below 15 percent of shown readings', () => {
  const cities = [asha, { latitude: 12.2958, longitude: 76.6394 }, { latitude: 28.6139, longitude: 77.209 },
    { latitude: 19.076, longitude: 72.8777 }, { latitude: 13.0827, longitude: 80.2707 }];
  let seed = 817;
  let shown = 0;
  let care = 0;
  for (let i = 0; i < 600; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const birthInstantUtc = new Date(Date.UTC(1975, 0, 1) + seed * 1000 / 4).toISOString();
    const input = { ...asha, ...cities[i % cities.length], birthInstantUtc };
    const { comfort } = evaluateCarD16(engine.computeFacts(input), input, port);
    if (comfort?.state === 'shown') {
      shown++;
      if (comfort.band === 'take_care') care++;
    }
  }
  expect(shown).toBeGreaterThan(550);
  expect(care).toBeGreaterThan(0);
  expect(care / shown, `${care} of ${shown} shown readings used Take care`).toBeLessThanOrEqual(0.15);
}, 30000);
