import { beforeAll, expect, it } from 'vitest';
import { resolveBirth } from '../../packages/core/src';
import { createVedicNatalReadingEngine } from '../../packages/engine-vedic/src';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import { fromVedicNatalReadings } from '../../packages/interpretation/src';
import reference from './vedic.json';

const lens = 'vedic.houses.benefic-lens-on-dusthana';
const brahma = 'vedic.yoga-candidates.brahma';
const window = {
  startUtc: '2026-01-01T00:00:00Z',
  endUtc: '2026-01-02T00:00:00Z',
};
const meera = reference.fixtures.find((f) => f.name === 'Meera')!;
const kabir = reference.fixtures.find((f) => f.name === 'Kabir')!;
const dev = reference.fixtures.find((f) => f.name === 'Dev' && f.precision === 'unknown')!;

let engine: ReturnType<typeof createVedicNatalReadingEngine>;
beforeAll(async () => {
  engine = createVedicNatalReadingEngine(await createSwissEphemeris());
});

function readings(f: typeof meera, time = f.time) {
  return engine.computeFacts({
    birthInstantUtc: resolveBirth(f.date, time, f.timeZone),
    timeZone: f.timeZone,
    latitude: f.latitude,
    longitude: f.longitude,
    timePrecision: f.precision === 'unknown' ? 'unknown' : 'known',
  }, []);
}

// Synthetic time variants retain the fixtures' dates and cities.
it('emits one lens match when Jupiter aspects both the 8th and 12th houses', () => {
  // Pisces rises. From Gemini, Jupiter aspects Libra (5th) and Aquarius (9th).
  const matches = readings(meera, '13:00');
  const yogas = matches.filter((match) => match.factor === 'yoga');
  expect(yogas).toEqual([{
    ruleId: lens,
    lifeAreas: [],
    factor: 'yoga',
    layer: 'base',
    evidence: ['jupiter'],
  }]);
  expect(matches.some((match) =>
    /^vedic\.aspects\.jupiter-aspects-house-(6|8|12)$/.test(match.ruleId),
  )).toBe(false);
  expect(fromVedicNatalReadings(yogas, window, 'A').signals).toMatchObject([
    { readingId: lens, lifeAreas: [], tag: 'CLASSICAL' },
  ]);
});

it('matches strict Brahma for Aquarius Lagna', () => {
  // Jupiter and Venus conjoin in Gemini as each other's reference lords.
  // Mercury in Taurus is tenth from Saturn, the Lagna lord, in Leo.
  const yogas = readings(kabir, '00:30').filter((match) => match.factor === 'yoga');
  expect(yogas).toEqual([{
    ruleId: brahma,
    lifeAreas: ['friends-gains', 'learning'],
    factor: 'yoga',
    layer: 'base',
    evidence: ['jupiter', 'venus', 'mercury'],
  }]);
  expect(fromVedicNatalReadings(yogas, window, 'A').signals).toMatchObject([
    { readingId: brahma, lifeAreas: ['friends-gains', 'learning'], tag: 'CLASSICAL' },
  ]);
});

it('blocks Brahma for Sagittarius Lagna even when the inclusive angular checks hold', () => {
  expect(readings(meera, '08:00').map((match) => match.ruleId)).not.toContain(brahma);
});

it('omits Lagna-dependent yoga matches for Dev with unknown time', () => {
  expect(readings(dev).filter((match) => match.factor === 'yoga')).toEqual([]);
});
