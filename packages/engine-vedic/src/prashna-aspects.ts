import type { ClassicalPlanet as Planet, EphemerisPort } from '@bhava360/core';
import { mod, planets } from './strength-chart';
import { crossing, motion } from './transit-windows';

export interface AspectTable {
  orb_degrees: Record<Planet, number>;
  angles: Record<number, 'support' | 'friction' | 'context'>;
}
type Position = { longitude: number; speed: number };
type Positions = Record<Planet, Position>;
export function contact(
  table: AspectTable,
  pos: Positions,
  a: Planet,
  b: Planet,
) {
  if (a === b) return null;
  const x = pos[a],
    y = pos[b];
  const ray =
    30 * mod(Math.floor(y.longitude / 30) - Math.floor(x.longitude / 30), 12);
  const angle = Math.min(ray, 360 - ray);
  if (!Object.hasOwn(table.angles, angle)) return null;
  const orb = (table.orb_degrees[a] + table.orb_degrees[b]) / 2;
  const residual = mod(y.longitude - x.longitude - ray + 180) - 180;
  if (Math.abs(residual) > orb) return null;
  const slope = y.speed - x.speed;
  const state =
    residual === 0
      ? 'exact'
      : slope === 0
        ? 'stationary'
        : residual * slope < 0
          ? 'applying'
          : 'separating';
  return { a, b, ray, angle, orb, residual, state } as const;
}
type Contact = NonNullable<ReturnType<typeof contact>>;

/** Search in elapsed days in either direction. Split at individual and relative
 * stations before bisecting. A change of sign does not truncate a ray. */
export function questionMotion(
  port: EphemerisPort,
  epoch: number,
  table: AspectTable,
) {
  const cache = new Map<string, Position>();
  function at(g: Planet, t: number) {
    const key = g + '/' + t;
    let p = cache.get(key);
    if (!p) {
      p = motion(port, epoch + t, g);
      if (!Number.isFinite(p.speed) || !Number.isFinite(p.longitude))
        throw new RangeError('Missing question motion');
      cache.set(key, p);
    }
    return p;
  }
  function root(
    a: Planet,
    b: Planet,
    ray: number,
    horizon: number,
    back: boolean,
    stopAtStation: boolean,
  ) {
    const time = (t: number) => (back ? -t : t);
    const error = (t: number) =>
      mod(at(b, time(t)).longitude - at(a, time(t)).longitude - ray + 180) -
      180;
    const speed = (t: number) => at(b, time(t)).speed - at(a, time(t)).speed;
    for (let l = 0; l < horizon; ) {
      const r = Math.min(horizon, l + 0.25);
      let end = r;
      let stop = false;
      for (const g of stopAtStation ? [a, b] : []) {
        const s = at(g, time(l)).speed;
        if (s === 0) return null;
        if (s * at(g, time(r)).speed <= 0) {
          end = Math.min(
            end,
            crossing(l, r, (t) => s * at(g, time(t)).speed <= 0),
          );
          stop = true;
        }
      }
      const cuts = [end];
      if (speed(l) * speed(end) < 0)
        cuts.unshift(crossing(l, end, (t) => speed(l) * speed(t) <= 0));
      let lo = l;
      for (const hi of cuts) {
        const e = error(lo),
          f = error(hi);
        if (e !== 0 && e * f <= 0 && Math.abs(f - e) < 180) {
          const t = crossing(lo, hi, (v) => e * error(v) <= 0);
          if (!stop || t < end - 1e-8) return t;
        }
        lo = hi;
      }
      if (stop) return null;
      l = r;
    }
    return null;
  }
  const rays = new Set(
    Object.keys(table.angles).flatMap((key) => [
      Number(key),
      mod(-Number(key)),
    ]),
  );
  function verified(
    hit: Contact,
    horizon: number,
    back = false,
    expectedCollection?: Contact,
  ) {
    const t = root(hit.a, hit.b, hit.ray, horizon, back, true);
    if (t === null) return null;
    // An intervening exact contact with a third graha interrupts the sequence.
    for (const third of planets.filter((g) => g !== hit.a && g !== hit.b)) {
      for (const actor of [hit.a, hit.b]) {
        for (const ray of rays) {
          if (
            actor === expectedCollection?.a &&
            third === expectedCollection.b &&
            ray === expectedCollection.ray
          )
            continue;
          const block = root(actor, third, ray, t, back, false);
          if (block !== null && block < t - 1e-8) return null;
        }
      }
    }
    return epoch + (back ? -t : t);
  }
  return (...args: Parameters<typeof verified>) => {
    try {
      return verified(...args);
    } catch (error) {
      // Missing trajectory samples withhold this witness, preserving chart-time testimony.
      if (error instanceof RangeError) return null;
      throw error;
    }
  };
}

export function transferWitness(
  table: AspectTable,
  pos: Positions,
  a: Planet,
  b: Planet,
  bridge: Planet,
  verified: ReturnType<typeof questionMotion>,
  forward: number,
  history: number,
) {
  if (!history || new Set([a, b, bridge]).size !== 3) return null;
  const direct = contact(table, pos, a, b);
  if (direct?.state === 'applying' || direct?.state === 'exact') return null;
  const hits = [
    contact(table, pos, bridge, a),
    contact(table, pos, bridge, b),
  ] as const;
  const [x, y] = hits;
  if (!x || !y) return null;
  const v = Math.abs(pos[bridge].speed),
    u = Math.abs(pos[a].speed),
    w = Math.abs(pos[b].speed);
  if (v < Math.min(u, w) && x.state === 'applying' && y.state === 'applying') {
    // The earlier collection is expected on the way to the second.
    if (
      verified(x, forward) !== null &&
      verified(y, forward, false, x) !== null
    )
      return 'yamaya';
    if (
      verified(y, forward) !== null &&
      verified(x, forward, false, y) !== null
    )
      return 'yamaya';
  }
  if (
    v > Math.max(u, w) &&
    [x.state, y.state].includes('applying') &&
    [x.state, y.state].includes('separating')
  ) {
    const past = x.state === 'separating' ? x : y,
      future = past === x ? y : x;
    if (
      verified(past, history, true) !== null &&
      verified(future, forward) !== null
    )
      return 'nakta';
  }
  return null;
}
