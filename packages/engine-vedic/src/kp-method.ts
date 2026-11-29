import { readFileSync } from 'node:fs';
import type { ClassicalPlanet } from '@bhava360/core';
export type KpBody = ClassicalPlanet | 'rahu' | 'ketu';
export const classical: ClassicalPlanet[] = [
  'sun',
  'moon',
  'mars',
  'mercury',
  'jupiter',
  'venus',
  'saturn',
];
export const grahas: KpBody[] = [...classical, 'rahu', 'ketu'];
const rulers: ClassicalPlanet[] = [
  'mars',
  'venus',
  'mercury',
  'moon',
  'sun',
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'saturn',
  'jupiter',
];
export function byBody<T>(f: (g: KpBody) => T) {
  return Object.fromEntries(grahas.map((g) => [g, f(g)])) as Record<KpBody, T>;
}
export function wrap(x: number) {
  return x >= 0 && x < 360 ? x : ((x % 360) + 360) % 360;
}
interface Row {
  number: number;
  start_arcsec: number;
  end_arcsec: number;
  sign: number;
  nakshatra: number;
  star_lord: KpBody;
  sub_lord: KpBody;
}
interface EventGroup {
  event: string;
  houses: number[];
  negating_houses: number[];
  entry: string;
}
function load() {
  const data = JSON.parse(
    readFileSync(
      new URL('../../../kb/dist-json/admin/kp.json', import.meta.url),
      'utf8',
    ),
  );
  const resource = (key: string) => data.resources['kp/' + key + '.yaml'];
  const rows: Row[] = resource('number-horary/249-divisions').intervals;
  const divisions = resource('star-sub-lords/divisions'),
    policy = resource('significators/bhava360');
  const groups: Record<number, EventGroup> =
    resource('cusps/event-groups').events;
  const weights: Record<KpBody, number> = divisions.lord_years_in_order;
  const order = [...new Set(rows.map((r) => r.star_lord))];
  const parent = (a: Row, b: Row) =>
    a.nakshatra === b.nakshatra && a.sub_lord === b.sub_lord;
  function lookup(longitude: number) {
    if (!Number.isFinite(longitude))
      throw new RangeError('Invalid KP longitude');
    const degree = wrap(longitude);
    // Compare in the same units as the input, including at exact rational row starts.
    let lo = 0,
      hi = rows.length;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >>> 1;
      if (degree < rows[mid].start_arcsec / 3600) hi = mid;
      else lo = mid;
    }
    const row = rows[lo];
    const start =
      lo && parent(row, rows[lo - 1])
        ? rows[lo - 1].start_arcsec
        : row.start_arcsec;
    const end =
      lo + 1 < rows.length && parent(row, rows[lo + 1])
        ? rows[lo + 1].end_arcsec
        : row.end_arcsec;
    let years = 0,
      subSubLord = row.sub_lord;
    for (let i = 0; i < order.length; i++) {
      subSubLord = order[(order.indexOf(row.sub_lord) + i) % order.length];
      years += weights[subSubLord];
      if (
        degree <
        (start * divisions.cycle_years + (end - start) * years) /
          (3600 * divisions.cycle_years)
      )
        break;
    }
    return {
      longitude: degree,
      number: row.number,
      sign: row.sign,
      signLord: rulers[row.sign - 1],
      star: row.nakshatra,
      starLord: row.star_lord,
      subLord: row.sub_lord,
      subSubLord,
      start: start / 3600,
      end: end / 3600,
    };
  }
  return {
    rows,
    order,
    weights,
    cycle: Number(divisions.cycle_years),
    starWidth: Number(divisions.star_width_arcseconds) / 3600,
    lookup,
    policy,
    groups,
    rules: data.rules,
    chain: resource('judgement/chain'),
  };
}
let loaded: ReturnType<typeof load> | undefined;
export const kpMethod = () => (loaded ??= load());
export type Placement = ReturnType<ReturnType<typeof load>['lookup']>;
export function validCusps(c: number[]) {
  return (
    c.length === 12 &&
    c.every((x) => Number.isFinite(x) && x >= 0 && x < 360) &&
    new Set(c).size === 12 &&
    c.filter((x, i) => x > c[(i + 1) % 12]).length === 1
  );
}
export function occupied(c: number[], x: number) {
  return 1 + c.findIndex((a, i) => wrap(x - a) < wrap(c[(i + 1) % 12] - a));
}
export function judge(group: EventGroup, links: number[] | null) {
  const outcomes: Record<
    string,
    'promised' | 'denied' | 'mixed' | 'unrelated' | 'unknown'
  > = kpMethod().chain.outcomes;
  if (!links) return outcomes.incomplete;
  const support = group.houses.some((h) => links.includes(h)),
    denial = group.negating_houses.some((h) => links.includes(h));
  return outcomes[
    support
      ? denial
        ? 'both'
        : 'support only'
      : denial
        ? 'negating only'
        : 'neither'
  ];
}
export function testimony(p: Record<KpBody, Placement>, c: Placement[]) {
  const frame = c.map((x) => x.longitude);
  const home = byBody((g) => occupied(frame, p[g].longitude));
  const owned = byBody((g) =>
    c.flatMap((x, i) => (x.signLord === g ? [i + 1] : [])),
  );
  const levels = byBody((g) => ({
    star_occupied: [home[p[g].starLord]],
    planet_occupied: [home[g]],
    star_owned: owned[p[g].starLord],
    planet_owned: owned[g],
  }));
  const orb: number = kpMethod().policy.four_step.conjunction_orb_degrees;
  return byBody((g) => {
    const agents =
      g === 'rahu' || g === 'ketu'
        ? [
            ...new Set([
              p[g].signLord,
              p[g].starLord,
              ...classical.filter(
                (a) =>
                  Math.abs(wrap(p[a].longitude - p[g].longitude + 180) - 180) <=
                  orb,
              ),
            ]),
          ].filter((a) => a !== g)
        : [];
    const represented = agents.map((actor) => ({
      actor,
      levels: levels[actor],
    }));
    const houses = [
      ...new Set(
        [levels[g], ...agents.map((a) => levels[a])].flatMap((level) =>
          Object.values(level).flat(),
        ),
      ),
    ].sort((a, b) => a - b);
    const steps = [
      g,
      p[g].starLord,
      p[g].subLord,
      p[p[g].subLord].starLord,
    ].map((actor, i) => {
      const principal =
        i === 1 ||
        i === 3 ||
        p[actor].starLord === actor ||
        !grahas.some((a) => p[a].starLord === actor);
      const primary = principal
        ? [
            home[actor],
            ...owned[actor].filter((h) => !Object.values(home).includes(h)),
          ]
        : [];
      const secondary = [home[actor], ...owned[actor]].filter(
        (h) => !primary.includes(h),
      );
      return {
        actor,
        occupied: home[actor],
        owned: owned[actor],
        primary,
        secondary,
      };
    });
    return { levels: levels[g], represented, steps, houses };
  });
}
