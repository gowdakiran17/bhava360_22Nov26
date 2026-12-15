import type { WesternEphemerisPort } from '@bhava360/core';
import { expect, it } from 'vitest';
import { westernAreaLines } from './western-areas';

const profile = {
  id: 'dev', name: 'Dev', city: 'Chennai', latitude: 13.0827, longitude: 80.2707,
  timeZone: 'Asia/Kolkata', timePrecision: 'unknown' as const, birthInstantUtc: '1995-01-05T06:30:00Z',
};
const day = { startUtc: '2026-12-13T18:30:00Z', endUtc: '2026-12-14T18:30:00Z' };
const flags = ['engine.western.transits', 'engine.western.returns', 'engine.western.progressions', 'engine.western.solar-arc'];

// No ephemeris calls are permitted when the timing preconditions fail.
const port = {} as WesternEphemerisPort;
it('withholds timing for unknown birth time, pre-birth days and disabled features', () => {
  const known = { ...profile, timePrecision: 'known' as const };
  expect(westernAreaLines(port, profile, 'en', new Set(), flags, day)).toEqual([]);
  expect(westernAreaLines(port, known, 'kn', new Set(), [], day)).toEqual([]);
  expect(westernAreaLines(port, known, 'hi', new Set(), ['engine.western.solar-arc'], day)).toEqual([]);
  const before = { startUtc: '1995-01-03T18:30:00Z', endUtc: '1995-01-04T18:30:00Z' };
  expect(westernAreaLines(port, known, 'hi', new Set(), flags, before)).toEqual([]);
});
