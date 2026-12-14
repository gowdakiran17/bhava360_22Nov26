import type { EphemerisPort } from '@bhava360/core';
import type { Catalogue } from './catalogue';
import { birthWindow, lunarTimeline, type Period } from './dasha-common';
import type { VedicInput } from './index';

export const conditionalSystems = [
  'shodasottari', 'dwadasottari', 'panchottari', 'sataatbika',
  'chathuraaseethi-sama', 'dwisatpathi', 'shastihayani', 'shattrimsa-sama',
] as const;
export type ConditionalSystem = typeof conditionalSystems[number];

interface Data {
  gate: string;
  seed_star: number;
  count_direction: number;
  star_groups_27?: number[];
  order: string[];
  years: number[];
  cycle_years: number;
  clock: { days: number };
}
interface Chart {
  rising: number;
  sun: number;
  moon: number;
  day: boolean | null;
  ownerPosition: (sign: number) => number;
}

// Zero-based signs. Missing sunrise data only withholds the sect-dependent system.
export function eligible(gate: string, chart: Chart): boolean | null {
  const { rising, sun, moon, day, ownerPosition } = chart;
  const asc = Math.floor(rising / 30);
  const d9 = Math.floor(rising * 3 / 10) % 12;
  const solarHora = (asc % 2 === 0) === (rising % 30 < 15);
  const opposite = (asc + 6) % 12, tenth = (asc + 9) % 12;
  switch (gate) {
    case 'hora-matches-paksha': return solarHora === ((moon - sun + 360) % 360 < 180);
    case 'hora-matches-sect': return day === null ? null : solarHora === day;
    case 'venus-d9-lagna': return d9 === 1 || d9 === 6;
    case 'cancer-d12-lagna': return (asc + Math.floor((rising % 30) / 2.5)) % 12 === 3;
    case 'vargottama-lagna': return asc === d9;
    case 'sun-in-lagna': return asc === Math.floor(sun / 30);
    case 'tenth-lord-in-tenth': return ownerPosition(tenth) === tenth;
    case 'lagna-seventh-exchange-or-placement':
      return ownerPosition(asc) === opposite || ownerPosition(opposite) === asc;
    default: throw new RangeError('Unknown conditional gate');
  }
}

// Candidate clock for internal comparison. The seed star is the first counted star.
export function conditionalSeed(table: Data, moon: number) {
  const progress = moon * 3 / 40;
  const star = Math.floor(progress);
  const index = ((star + 1 - table.seed_star) * table.count_direction + 27) % 27;
  const groups = table.star_groups_27;
  if (!groups) return { first: index % table.order.length, fraction: progress - star };
  let start = 0;
  for (const [first, size] of groups.entries()) {
    if (index < start + size) return { first, fraction: (index - start + progress - star) / size };
    start += size;
  }
  throw new RangeError('Incomplete lunar groups');
}

export function conditional(port: EphemerisPort, kb: Catalogue, input: VedicInput, system: ConditionalSystem) {
  if (input.timePrecision === 'unknown' || !conditionalSystems.includes(system)) return null;
  const table: Data = kb.resources[`vedic/dashas/conditional/${system}.yaml`];
  const { bounds, epoch } = birthWindow(input);
  const signs = kb.resources['vedic/signs/catalog.yaml'].signs;
  const { latitude, longitude } = input;
  const sample = (jd: number) => {
    const rising = port.ascendant(jd, latitude, longitude, 'lahiri');
    const sun = port.longitude(jd, 'sun', 'lahiri');
    const moon = port.longitude(jd, 'moon', 'lahiri');
    if (sun.flag !== moon.flag) throw new Error('Mixed ephemerides');
    let day: boolean | null = null;
    if (table.gate === 'hora-matches-sect') {
      const rise = port.riseSet(jd, 'sun', 'rise', latitude, longitude);
      const set = port.riseSet(jd, 'sun', 'set', latitude, longitude);
      if (rise !== null && set !== null && rise !== set) day = set < rise;
    }
    const ok = eligible(table.gate, {
      rising, day, moon: moon.longitude, sun: sun.longitude,
      ownerPosition: sign => {
        const body = port.longitude(jd, signs[sign].lord, 'lahiri');
        if (body.flag !== moon.flag) throw new Error('Mixed ephemerides');
        return Math.floor(body.longitude / 30);
      },
    });
    return ok ? { ...conditionalSeed(table, moon.longitude), flag: moon.flag,
      star: Math.floor(moon.longitude * 3 / 40), asc: Math.floor(rising / 30) } : null;
  };
  const seed = sample(epoch.jdUt);
  if (!seed) return null;
  const steps = Math.max(1, Math.ceil((bounds[1] - bounds[0]) * 2880));
  for (let i = 0; i <= steps; i++) {
    const other = sample(bounds[0] + (bounds[1] - bounds[0]) * i / steps);
    if (!other || other.asc !== seed.asc || other.star !== seed.star || other.flag !== seed.flag) return null;
  }
  const { years, order, cycle_years: cycle, clock: { days } } = table;
  if (!(days > 0 && cycle > 0) || years.reduce((a, b) => a + b, 0) !== cycle)
    throw new RangeError('Invalid conditional clock');
  const weights = Object.fromEntries(order.map((lord, i) => [lord, years[i]]));
  const timeline: Period[] = [];
  const origin = epoch.jdUt - seed.fraction * years[seed.first] * days;
  for (let start = origin; start < epoch.jdUt + 120 * days; start += days * cycle)
    timeline.push(...lunarTimeline(start, days, seed.first, order, weights, cycle, 0));
  return timeline;
}
