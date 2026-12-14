import type { EphemerisPort } from '@bhava360/core';
import type { Catalogue } from './catalogue';
import { birthWindow, lunarTimeline, type Period } from './dasha-common';
import type { VedicInput } from './index';

const rulers = ['mars', 'venus', 'mercury', 'moon', 'sun', 'mercury',
  'venus', 'mars', 'jupiter', 'saturn', 'saturn', 'jupiter'] as const;

interface Table {
  arc_edges_minutes: number[];
  order: string[];
  years: number[];
  eligible_distances: number[];
  cycle_years: number;
  default_year: string;
  year_days: Record<string, number>;
}

export function ashtottariSeed(table: Table, moon: number, rising: number, ruler: number, node: number) {
  const sign = (degrees: number) => Math.floor(degrees / 30);
  const distance = (sign(node) - sign(ruler) + 12) % 12 + 1;
  if (sign(node) === sign(rising) || !table.eligible_distances.includes(distance)) return null;
  const edges = table.arc_edges_minutes;
  let arc = moon * 60;
  if (arc < edges[0]) arc += 21600;
  const first = edges.findIndex(edge => edge > arc) - 1;
  if (first < 0) throw new RangeError('Invalid Ashtottari lunar arc');
  return { first, fraction: (arc - edges[first]) / (edges[first + 1] - edges[first]) };
}

export function computeAshtottari(port: EphemerisPort, kb: Catalogue, input: VedicInput): Period[] {
  if (input.timePrecision === 'unknown') return [];
  const table: Table = kb.resources['vedic/dashas/ashtottari/periods.yaml'];
  const { epoch, bounds } = birthWindow(input);
  const seedAt = (jd: number) => {
    const asc = port.ascendant(jd, input.latitude, input.longitude, 'lahiri');
    const sign = Math.floor(asc / 30);
    const lord = port.longitude(jd, rulers[sign], 'lahiri');
    const node = port.longitude(jd, input.nodeType === 'true' ? 'trueNode' : 'meanNode', 'lahiri');
    const moon = port.longitude(jd, 'moon', 'lahiri');
    if (lord.flag !== moon.flag || node.flag !== moon.flag) throw new Error('Mixed ephemerides');
    const seed = ashtottariSeed(table, moon.longitude, asc, lord.longitude, node.longitude);
    return seed && { ...seed, sign, flag: moon.flag };
  };
  const seed = seedAt(epoch.jdUt);
  if (!seed || !bounds.every(jd => {
    const other = seedAt(jd);
    return other && other.sign === seed.sign && other.first === seed.first && other.flag === seed.flag;
  })) return [];
  const { order, years, cycle_years: cycle } = table;
  const days = Number(table.year_days[table.default_year]);
  if (!(days > 0) || cycle !== 108 || years.reduce((a, b) => a + b, 0) !== cycle)
    throw new Error('Invalid Ashtottari clock');
  const weights = Object.fromEntries(order.map((lord, i) => [lord, years[i]]));
  const origin = epoch.jdUt - seed.fraction * years[seed.first] * days;
  const result: Period[] = [];
  for (let start = origin; start < epoch.jdUt + 120 * days; start += cycle * days) {
    result.push(...lunarTimeline(start, days, seed.first, order, weights, cycle, 1, 1));
  }
  return result;
}
