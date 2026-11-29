import {
  birthEpoch,
  type EphemerisFlag,
  type WesternEphemerisPort,
} from '@bhava360/core';
import { natalChart, type WesternInput } from './index';
import { method, wrap, type Planet } from './method';
import type { Motion } from './transit-solver';

export interface DirectionWindowInput extends WesternInput {
  windowStartUtc: string;
  windowEndUtc: string;
}

export function directionWindow(
  port: WesternEphemerisPort,
  input: DirectionWindowInput,
) {
  const jd = (utc: string) => birthEpoch(utc, 'UTC', 'known').jdUt;
  const birth = jd(input.birthInstantUtc),
    start = jd(input.windowStartUtc),
    end = jd(input.windowEndUtc);
  const year = method().secondaryDaysPerYear;
  if (start < birth || start >= end || end - start > 100 * year)
    throw new RangeError('Expected a post-birth window of up to 100 years');
  const natal = natalChart(port, input);
  return { natal, birth, start, end, year };
}

export function tropicalMotion(
  port: WesternEphemerisPort,
  body: Planet,
  flag: EphemerisFlag,
) {
  const cache = new Map<number, Motion>();
  return (jd: number) => {
    const saved = cache.get(jd);
    if (saved) return saved;
    const p = port.longitude(jd, body, 'tropical');
    if (
      p.flag !== flag ||
      !Number.isFinite(p.longitude) ||
      !Number.isFinite(p.speed)
    )
      throw new RangeError('Invalid tropical ephemeris motion');
    const value = { longitude: wrap(p.longitude), speed: p.speed };
    cache.set(jd, value);
    return value;
  };
}
