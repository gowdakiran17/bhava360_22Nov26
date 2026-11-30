import { utcAtJulianDay } from '@bhava360/core';
import { method, type Aspect, type Planet, type Point } from './method';
import {
  motionGrid,
  signed,
  solvePasses,
  toleranceDays,
  type Motion,
} from './transit-solver';

export interface TimedContact {
  approximate?: true;
  orb?: number;
  mover: Planet;
  target: Point;
  aspect: Aspect;
  orientedAngle: number;
  inOrb: boolean;
  state: 'applying' | 'exact' | 'separating' | null;
  passes: {
    enter: string | null;
    leave: string | null;
    exact: string[];
    stations: string[];
    clipped: boolean;
  }[];
}

export function timedContacts(
  mover: Planet,
  targets: [Point, number, number?][],
  aspects: Aspect[],
  baseOrb: number,
  at: (t: number) => Motion,
  grid: ReturnType<typeof motionGrid>,
  now: number,
  coverage: 'possible' | 'whole-interval' = 'possible',
) {
  const contacts: TimedContact[] = [];
  const current = at(now);
  for (const [target, lon, arc] of targets)
    for (const aspect of aspects) {
      // Intersection of all admissible orbs around the natal interval.
      const orb =
        coverage === 'whole-interval'
          ? baseOrb - (arc ?? 0)
          : baseOrb + (arc ?? 0);
      if (orb < 0) continue;
      const angle = method().orbs[aspect].angle;
      for (const orientedAngle of angle === 0 || angle === 180
        ? [angle]
        : [angle, -angle]) {
        const deviation = (t: number) =>
          signed(at(t).longitude - lon - orientedAngle);
        const d = deviation(now);
        const inOrb = Math.abs(d) <= orb;
        const passes = solvePasses(deviation, grid, orb);
        if (!passes.length && !inOrb) continue;
        const state =
          Math.abs(d) <= Math.max(1e-9, Math.abs(current.speed) * toleranceDays)
            ? 'exact'
            : d * current.speed < 0
              ? 'applying'
              : 'separating';
        contacts.push({
          mover,
          target,
          aspect,
          orientedAngle,
          inOrb,
          state: arc === undefined ? state : null,
          ...(arc === undefined ? {} : { approximate: true as const, orb }),
          passes: passes.map((p) => ({
            clipped: p.clipped,
            enter: p.enter === null ? null : utcAtJulianDay(p.enter),
            leave: p.leave === null ? null : utcAtJulianDay(p.leave),
            exact: arc === undefined ? p.exact.map(utcAtJulianDay) : [],
            stations: p.stations.map(utcAtJulianDay),
          })),
        });
      }
    }
  return contacts;
}
