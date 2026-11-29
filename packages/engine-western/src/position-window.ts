import type { TropicalHouses } from '@bhava360/core';
import { houseOf, signs, wrap } from './method';

export interface Motion {
  longitude: number;
  speed: number;
}
export function refineStations<S>(
  a: number,
  b: number,
  left: S,
  right: S,
  sample: (t: number) => S,
  rates: readonly ((s: S) => number | undefined)[],
) {
  for (const rate of rates) {
    const x = rate(left),
      y = rate(right);
    if (x === undefined || y === undefined || !(x * y < 0)) continue;
    let l = a,
      r = b;
    while (r - l > 1e-8) {
      const mid = (l + r) / 2,
        v = rate(sample(mid));
      if (v === undefined) break;
      if (x * v <= 0) r = mid;
      else l = mid;
    }
    sample((l + r) / 2);
  }
}
export function stablePosition<S extends { frame: TropicalHouses | null }>(
  p: Motion,
  frame: TropicalHouses | null,
  rows: readonly S[],
  motion: (s: S) => Motion,
  precise: boolean,
  useHouses: boolean,
) {
  const signOf = (v: number) => signs[Math.floor(wrap(v) / 30)];
  const sign = signOf(p.longitude),
    retro = p.speed < 0,
    h = useHouses && frame ? houseOf(frame.cusps, p.longitude) : null;
  const stableSign = rows.every((s) => signOf(motion(s).longitude) === sign);
  const stableMotion = rows.every((s) => motion(s).speed < 0 === retro);
  return {
    longitude: precise && stableSign ? p.longitude : null,
    speed: precise && stableMotion ? p.speed : null,
    retrograde: stableMotion ? retro : null,
    sign: stableSign ? sign : null,
    house:
      h !== null &&
      rows.every(
        (s) => s.frame && houseOf(s.frame.cusps, motion(s).longitude) === h,
      )
        ? h
        : null,
  };
}
