// A fixed natal longitude makes each extremum of the deviation a mover station.
export const toleranceDays = 1e-8;
const angularEpsilon = 1e-9;
export interface Motion {
  longitude: number;
  speed: number;
}
export const signed = (degrees: number) =>
  (((degrees % 360) + 540) % 360) - 180;

export function bisect(fn: (t: number) => number, a: number, b: number) {
  const left = fn(a);
  if (left === 0) return a;
  if (fn(b) === 0) return b;
  while (b - a > toleranceDays) {
    const mid = (a + b) / 2;
    const value = fn(mid);
    if (value === 0) return mid;
    if (Math.sign(value) === Math.sign(left)) a = mid;
    else b = mid;
  }
  return (a + b) / 2;
}

export function motionGrid(
  at: (t: number) => Motion,
  start: number,
  end: number,
  step: number,
) {
  const times = new Set([start, end]);
  const stations = new Set<number>();
  for (let a = start; a < end; ) {
    const b = Math.min(end, a + step);
    times.add(b);
    const x = at(a).speed,
      y = at(b).speed;
    if (x === 0 && y !== 0) stations.add(a);
    if (y === 0 && x !== 0) stations.add(b);
    if (x * y < 0) stations.add(bisect((t) => at(t).speed, a, b));
    a = b;
  }
  for (const t of stations) times.add(t);
  return {
    times: [...times].sort((a, b) => a - b),
    stations: [...stations].sort((a, b) => a - b),
    startSpeed: at(start).speed,
    endSpeed: at(end).speed,
  };
}

interface Interval {
  start: number;
  end: number;
  exact: number[];
}
export function solvePasses(
  deviation: (t: number) => number,
  grid: ReturnType<typeof motionGrid>,
  orb: number,
) {
  const intervals: Interval[] = [];
  const { times } = grid;
  // Each segment is monotone. Follow the short continuous arc across the zodiac seam.
  for (let i = 1; i < times.length; i++) {
    const a = times[i - 1],
      b = times[i];
    const x = signed(deviation(a)),
      y = x + signed(deviation(b) - x);
    if (
      Math.min(x, y) > orb + angularEpsilon ||
      Math.max(x, y) < -orb - angularEpsilon
    )
      continue;
    const root = (level: number) => {
      if (Math.abs(x - level) <= angularEpsilon) return a;
      if (Math.abs(y - level) <= angularEpsilon) return b;
      return bisect((t) => x + signed(deviation(t) - x) - level, a, b);
    };
    const start =
      Math.abs(x) <= orb + angularEpsilon ? a : root(Math.sign(x) * orb);
    const end =
      Math.abs(y) <= orb + angularEpsilon ? b : root(Math.sign(y) * orb);
    const exact =
      Math.min(x, y) <= angularEpsilon && Math.max(x, y) >= -angularEpsilon
        ? root(0)
        : undefined;
    let last = intervals.at(-1);
    if (!last || start > last.end + toleranceDays) {
      last = { start, end, exact: [] };
      intervals.push(last);
    } else last.end = end;
    if (
      exact !== undefined &&
      Math.abs(exact - (last.exact.at(-1) ?? -Infinity)) > toleranceDays
    )
      last.exact.push(exact);
  }
  return intervals.map(({ start, end, exact }) => {
    // On an inclusive edge, distinguish an entry from the last instant of
    // an earlier pass. At a stationary edge the two sides share the extremum.
    const continues = (t: number, outwardSpeed: number) => {
      const d = deviation(t);
      if (Math.abs(d) < orb - angularEpsilon) return true;
      return outwardSpeed === 0 ? end > start : d * outwardSpeed < 0;
    };
    const enter =
      start === times[0] && continues(start, -grid.startSpeed) ? null : start;
    const leave =
      end === times.at(-1) && continues(end, grid.endSpeed) ? null : end;
    return {
      enter,
      leave,
      clipped: enter === null || leave === null,
      exact,
      stations: grid.stations.filter((t) => t >= start && t <= end),
    };
  });
}
