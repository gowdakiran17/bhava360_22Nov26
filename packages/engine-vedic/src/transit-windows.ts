import { firstCrossing } from './lunar-calendar';
import { utcAtJulianDay, type EphemerisPort } from '@bhava360/core';
import { bodies, mod } from './strength-chart';

export type Graha = (typeof bodies)[number];
export function motion(
  port: EphemerisPort,
  jd: number,
  body: Graha,
  nodeType: 'mean' | 'true' = 'mean',
) {
  const node = body === 'rahu' || body === 'ketu';
  const p = port.longitude(
    jd,
    node ? (nodeType === 'true' ? 'trueNode' : 'meanNode') : body,
    'lahiri',
  );
  return body === 'ketu' ? { ...p, longitude: mod(p.longitude + 180) } : p;
}

interface Interval {
  start: number;
  end: number;
  cell: number; // Unwrapped index distinguishes a return from a new revolution.
  reentry: boolean;
}
export function crossing(
  lo: number,
  hi: number,
  reached: (jd: number) => boolean,
) {
  while (hi - lo > 1e-8) {
    const mid = (lo + hi) / 2;
    if (reached(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}

export function transitWindows(
  port: EphemerisPort,
  body: Graha,
  start: number,
  end: number,
  origin = 0,
  nodeType: 'mean' | 'true' = 'mean',
  cellWidth: 30 | 3.75 = 30,
) {
  if (!(Number.isFinite(start) && Number.isFinite(end) && end > start))
    throw new RangeError('Expected a nonempty UTC range');
  const at = (jd: number) => motion(port, jd, body, nodeType);
  let previous = at(start);
  let angle = mod(previous.longitude - origin);
  const windows: Interval[] = [
    { start, end, cell: Math.floor(angle / cellWidth), reentry: false },
  ];
  const visited = new Set([windows[0].cell]);
  // Each bracket spans less than one sign and at most one station for these bodies.
  const step =
    body === 'moon'
      ? 1
      : nodeType === 'true' && (body === 'rahu' || body === 'ketu')
        ? 0.25
        : body === 'saturn' || body === 'jupiter'
          ? 14
          : 5;
  for (let left = start; left < end; ) {
    const right = Math.min(left + (step * cellWidth) / 30, end);
    const next = at(right);
    let lo = left;
    const points = [right];
    if (previous.speed < 0 !== next.speed < 0)
      points.unshift(
        crossing(left, right, (t) => at(t).speed < 0 === next.speed < 0),
      );
    for (const hi of points) {
      const p = hi === right ? next : at(hi);
      const unwrap = (longitude: number) =>
        angle + mod(longitude - previous.longitude + 180) - 180;
      const nextAngle = unwrap(p.longitude);
      const cell = Math.floor(nextAngle / cellWidth);
      const current = windows[windows.length - 1];
      if (cell !== current.cell) {
        const t = crossing(
          lo,
          hi,
          (jd) => Math.floor(unwrap(at(jd).longitude) / cellWidth) === cell,
        );
        if (t < end) {
          current.end = t;
          windows.push({ start: t, end, cell, reentry: visited.has(cell) });
          visited.add(cell);
        }
      }
      previous = p;
      angle = nextAngle;
      lo = hi;
    }
    left = right;
  }
  return windows;
}

export function dated(w: Interval) {
  return {
    startUtc: utcAtJulianDay(w.start),
    endUtc: utcAtJulianDay(w.end),
    reentry: w.reentry,
  };
}

// Each step spans less than half a revolution. Split at extrema before looking
// for threshold crossings, so a short retrograde excursion has two boundaries.
export function angleCuts(
  start: number,
  end: number,
  step: number,
  angle: (t: number) => number,
  edges: number[],
  add: (t: number) => void,
  speed?: (t: number) => number,
) {
  for (let a = start; a < end; ) {
    const b = Math.min(end, a + step),
      points = [b];
    if (speed && speed(a) < 0 !== speed(b) < 0) {
      const negative = speed(b) < 0;
      const station = firstCrossing(a, b, (t) => speed(t) < 0 === negative);
      points.unshift(station);
      add(station);
    }
    let lo = a;
    for (const hi of points) {
      const origin = angle(lo);
      const unwrap = (t: number) => origin + mod(angle(t) - origin + 180) - 180;
      const finish = unwrap(hi),
        forward = finish > origin;
      for (const e of edges) {
        const target = forward
          ? origin + mod(e - origin)
          : origin - mod(origin - e);
        if (target === origin || (forward ? target > finish : target < finish))
          continue;
        add(
          firstCrossing(lo, hi, (t) =>
            forward ? unwrap(t) >= target : unwrap(t) < target,
          ),
        );
      }
      lo = hi;
    }
    a = b;
  }
}
