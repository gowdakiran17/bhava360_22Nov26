import { dualLord } from './dual-lord';
import {
  utcAtJulianDay,
  type EphemerisPort,
  type ClassicalPlanet,
} from '@bhava360/core';
import type { Catalogue, YearClock } from './catalogue';
import { birthWindow, type BirthDashaInput } from './dasha-common';
import { mod, planets } from './strength-chart';

export interface CharaInput extends BirthDashaInput {
  latitude: number;
  longitude: number;
  nodeType?: 'mean' | 'true';
  yearClock?: YearClock;
}
interface Sign {
  id: string;
  lord: ClassicalPlanet;
}
interface Dignity {
  exaltation: string;
  debilitation: string;
}
interface CharaMajor {
  sign: string;
  lord: string;
  cycle: number;
  years: number;
  startUtc: string;
  endUtc: string;
  children: {
    sign: string;
    startUtc: string;
    endUtc: string;
    verification: 'unverified';
    visibility: 'admin-only';
  }[];
}
function connected(source: number, target: number) {
  if (source === target) return true;
  const a = source % 3,
    b = target % 3;
  if (a === 2 || b === 2) return a === b;
  const offset = mod(source - target, 12);
  return a !== b && offset !== 1 && offset !== 11;
}
// The two dual signs use the period-specific last comparison, before the first-pass cap.
function resolvePeriod(
  sign: number,
  signs: Sign[],
  positions: Record<string, number>,
  dignities: Record<string, Dignity>,
  step: number,
) {
  const usual = signs[sign].lord;
  function adjustment(lord: string) {
    const dignity = dignities[lord],
      occupied = signs[positions[lord]].id;
    return (
      Number(occupied === dignity?.exaltation) -
      Number(occupied === dignity?.debilitation)
    );
  }
  function years(lord: string) {
    return (mod(step * (positions[lord] - sign), 12) || 12) + adjustment(lord);
  }
  const other =
    signs[sign].id === 'scorpio'
      ? 'ketu'
      : signs[sign].id === 'aquarius'
        ? 'rahu'
        : null;
  const lord = other
    ? dualLord(
        sign,
        usual,
        other,
        positions,
        signs.map((s) => s.lord),
        connected,
        (g) => adjustment(g) > 0,
        years,
      )
    : usual;
  if (!lord) return null;
  return { lord, years: years(lord) };
}
export function computeChara(
  port: EphemerisPort,
  kb: Catalogue,
  input: CharaInput,
  system: 'chara' | 'narayana' = 'chara',
) {
  const table = kb.resources[`vedic/dashas/${system}/periods.yaml`];
  const signs: Sign[] = kb.resources['vedic/signs/catalog.yaml'].signs;
  const dignities = kb.resources['vedic/dignity/sign-dignities.yaml'].grahas;
  const yearClock: YearClock = input.yearClock ?? table.default_year;
  const yearDays = Number(table.year_days[yearClock]);
  if (!Number.isFinite(yearDays))
    throw new RangeError('Unknown Chara year clock');
  const { latitude, longitude, nodeType = 'mean' } = input;
  if (
    !Number.isFinite(latitude) ||
    Math.abs(latitude) > 90 ||
    !Number.isFinite(longitude) ||
    Math.abs(longitude) > 180 ||
    !['mean', 'true'].includes(nodeType)
  )
    throw new RangeError('Invalid birthplace or node type');
  const { epoch, bounds } = birthWindow(input);
  const base = {
    variantId: (table.profile ?? system) as string,
    yearClock,
    yearDays,
    workingInstantUtc: epoch.utc,
    timeZone: input.timeZone,
    timePrecision: input.timePrecision,
    nodeType,
    ayanamsaId: 'lahiri',
    houseSystem: 'whole-sign',
  };
  function withheld(reason: string, seed: string | null = null) {
    return { convention: { ...base, seed }, timeline: null, withheld: reason };
  }
  if (
    input.timePrecision === 'unknown' ||
    input.timePrecision === '±1 h' ||
    Math.abs(latitude) === 90
  )
    return withheld('lagna-unavailable');
  function ascSign(t: number) {
    try {
      return Math.floor(port.ascendant(t, latitude, longitude, 'lahiri') / 30);
    } catch (error) {
      if (
        error instanceof RangeError &&
        error.message === 'Ascendant unavailable'
      )
        return NaN;
      throw error;
    }
  }
  let seed = ascSign(epoch.jdUt);
  if (!signs[seed]) return withheld('lagna-unavailable');
  // Include both endpoints and the interior, including fast motion at high latitudes.
  const count = Math.ceil((bounds[1] - bounds[0]) * 2880);
  for (let i = 0; i <= count; i++) {
    if (ascSign(bounds[0] + ((bounds[1] - bounds[0]) * i) / count) !== seed)
      return withheld('lagna-unstable');
  }
  const positions: Record<string, number> = {};
  const node = port.longitude(
    epoch.jdUt,
    nodeType === 'mean' ? 'meanNode' : 'trueNode',
    'lahiri',
  );
  const degrees: Record<string, number> = {
    rahu: 30 - node.longitude % 30, ketu: 30 - node.longitude % 30,
  };
  positions.rahu = Math.floor(node.longitude / 30);
  positions.ketu = (positions.rahu + 6) % 12;
  for (const planet of planets) {
    const value = port.longitude(epoch.jdUt, planet, 'lahiri');
    if (value.flag !== node.flag)
      throw new Error('Mixed ephemerides in Chara chart');
    degrees[planet] = value.longitude % 30;
    positions[planet] = Math.floor(value.longitude / 30);
  }
  const foot = (s: number) =>
    table.even_footed.includes(signs[s].id) ? -1 : 1;
  const owners = signs.map((_, i) => resolvePeriod(i, signs, positions, dignities, foot(i)));
  if (owners.some(value => !value)) return withheld('dual-lord-tie', signs[seed].id);
  function rank(s: number) {
    const lord = owners[s]!.lord;
    return [
      Object.values(positions).filter(pos => pos === s).length,
      ['jupiter', 'mercury', lord].filter(g => connected(positions[g], s)).length,
      Number(planets.some(g => positions[g] === s && dignities[g]?.exaltation === signs[s].id)),
      Number(s % 2 !== positions[lord] % 2),
      s % 3, degrees[lord],
    ];
  }
  function stronger(s: number) {
    const opposite = (s + 6) % 12;
    const a = rank(s), b = rank(opposite);
    const index = a.findIndex((n, i) => n !== b[i]);
    return index < 0 ? null : a[index] > b[index] ? s : opposite;
  }
  const direction = (s: number, initial: number) =>
    positions.saturn === s ? 1 : positions.ketu === s ? -initial : initial;
  if (system === 'narayana') {
    const strong = stronger(seed);
    if (strong === null) return withheld('sign-strength-tie');
    seed = strong;
  }
  const baseStep = foot((seed + 8) % 12);
  const step = system === 'narayana' ? direction(seed, baseStep) : baseStep;
  const offsets: number[] = system === 'narayana' && positions.saturn !== seed
    ? table.normal_offsets[['movable', 'fixed', 'dual'][seed % 3]]
    : Array.from({ length: 12 }, (_, i) => i);
  const order = offsets.map(i => mod(seed + i * step, 12));
  const timeline: CharaMajor[] = [];
  let elapsed = 0;
  const instant = (years: number) =>
    utcAtJulianDay(epoch.jdUt + years * yearDays);
  const cycles = system === 'narayana' ? 2 : table.cycles;
  for (let cycle = 1; cycle <= cycles; cycle++) {
    for (const s of order) {
      const period = owners[s]!;
      const first = Math.min(table.first_pass_max_years, period.years);
      const years = cycle === 1 ? first : 12 - first;
      if (!years) continue;
      const sign = signs[s].id;
      let antarStep: number, firstChild: number;
      if (system === 'narayana') {
        const strong = stronger(s);
        if (strong === null) return withheld('sign-strength-tie');
        firstChild = positions[owners[strong]!.lord];
        antarStep = direction(strong, firstChild % 2 === 0 ? 1 : -1);
      } else {
        antarStep = table.antar_forward.includes(sign) ? 1 : -1;
        firstChild = s + antarStep;
      }
      const children: CharaMajor['children'] = Array.from(
        { length: 12 },
        (_, j) => ({
          sign: signs[mod(firstChild + j * antarStep, 12)].id,
          startUtc: instant(elapsed + (years * j) / 12),
          endUtc: instant(elapsed + (years * (j + 1)) / 12),
          verification: 'unverified',
          visibility: 'admin-only',
        }),
      );
      timeline.push({
        sign,
        lord: period.lord,
        cycle,
        years,
        startUtc: instant(elapsed),
        endUtc: instant(elapsed + years),
        children,
      });
      elapsed += years;
    }
  }
  return {
    convention: { ...base, ephemerisFlag: node.flag, seed: signs[seed].id },
    timeline,
    withheld: null,
  };
}
