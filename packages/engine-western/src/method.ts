import { readFileSync } from 'node:fs';
import type { ClassicalPlanet, TropicalHouseCode } from '@bhava360/core';
export type Planet = ClassicalPlanet | 'uranus' | 'neptune' | 'pluto';
export const personalPlanets = [
  'sun',
  'moon',
  'mercury',
  'venus',
  'mars',
] as const;
export type Point = Planet | 'asc' | 'mc';
export type HouseSystem = 'placidus' | 'koch' | 'whole-sign' | 'equal';
export type Aspect =
  | 'conjunction'
  | 'sextile'
  | 'square'
  | 'trine'
  | 'opposition'
  | 'quincunx';
type OrbTable = Record<Aspect, { angle: number; orb: number }>;
interface HousePolicy {
  default: HouseSystem;
  systems: Record<
    HouseSystem,
    { code: TropicalHouseCode; admin_label: string }
  >;
  fallback_labels: Record<'placidus' | 'koch', string>;
}
function transitOrb(
  table: Record<string, { orb: number }> | undefined,
  locked: number | undefined,
  aspects: string[],
) {
  const widths = aspects.map((a) => table?.[a]?.orb);
  if (locked !== undefined && widths.every((w) => w === locked) && locked > 0)
    return { source: 'kb' as const, degrees: locked };
  const available = [locked, ...widths].filter(
    (w): w is number => typeof w === 'number' && w > 0,
  );
  return { source: 'default' as const, degrees: Math.min(1, ...available) };
}
function load() {
  const data = JSON.parse(
    readFileSync(
      new URL('../../../kb/dist-json/admin/western.json', import.meta.url),
      'utf8',
    ),
  );
  const profile = data.resources['western/profile.yaml'];
  const [file, key] = profile.natal_orbs.split('#'),
    orbs = data.resources['western/' + file];
  return {
    planets: profile.planets.map((id: string) =>
      id.slice('western.planets.'.length),
    ) as Planet[],
    geometry: profile.pattern_geometry as Record<
      'grand-trine' | 't-square' | 'yod',
      { edges: Aspect[] }
    > & { stellium: { minimum_bodies: number } },
    edgeOrder: profile.pattern_edge_order as string[],
    traditional: data.resources['western/dignities/traditional.yaml'] as {
      domicile: ClassicalPlanet[];
      exaltation_zero_based: Record<ClassicalPlanet, number>;
      triplicity_day_night_participating: Record<string, ClassicalPlanet[]>;
      egyptian_bounds: [ClassicalPlanet, number][][];
    },
    transitOrb: transitOrb(orbs.transit, profile.transit_orb_degrees, [
      ...profile.natal_aspects,
      'quincunx',
    ]),
    solarArcOrb: transitOrb(
      orbs['solar-arc'],
      orbs['solar-arc'].conjunction.orb,
      profile.natal_aspects,
    ),
    secondaryDaysPerYear: profile.secondary_days_per_year as number,
    progressionOrb: transitOrb(
      orbs.progression,
      profile.secondary_orb_degrees,
      [...profile.natal_aspects, 'quincunx'],
    ),
    houses: profile.houses as HousePolicy,
    orbProfile: profile.natal_orbs as string,
    majors: profile.natal_aspects as Aspect[],
    orbs: orbs[key] as OrbTable,
    synastry: {
      table: orbs.synastry as OrbTable,
      profile: file + '#synastry',
      provenance: orbs.provenance.synastry as string,
      source: 'kb' as const,
    },
    composite: {
      table: orbs.composite as OrbTable,
      profile: file + '#composite',
      provenance: orbs.provenance.composite as string,
      source: 'kb' as const,
    },
    widening: orbs.widening_degrees as Record<Point, number>,
    displayLabels: profile.display_labels as Record<
      | 'contact'
      | 'asc_display'
      | 'transit_house'
      | 'exact_time'
      | 'natal_point'
      | 'unknown_time'
      | 'empty_period'
      | 'return_no_location'
      | 'point_unavailable_fortune'
      | 'point_unavailable_chiron',
      string
    > & {
      mover: Record<Planet, string>;
      aspect_verb: Record<Aspect, string>;
      house: Record<number, string>;
    },
    areas: data.resources[profile.period_area_map] as {
      house_areas: Record<number, string[]>;
      planet_fallback: Record<Planet, string[]>;
    },
    periodMovers: data.resources['western/personal-horoscopes/compose.yaml']
      .periods as Record<'day' | 'week' | 'month', Planet[]>,
    families: data.resources['western/personal-horoscopes/compose.yaml']
      .groups as Record<string, Aspect[]>,
    rules: data.rules as Record<
      string,
      { public_key: string; rule: { evidence: { direction: string } } }
    >,
  };
}
let cached: ReturnType<typeof load> | undefined;
export const method = () => (cached ??= load());
export const signs = [
  'aries',
  'taurus',
  'gemini',
  'cancer',
  'leo',
  'virgo',
  'libra',
  'scorpio',
  'sagittarius',
  'capricorn',
  'aquarius',
  'pisces',
] as const;
export const wrap = (v: number) =>
  v >= 0 && v < 360 ? v : ((v % 360) + 360) % 360;
export function validCusps(c: number[]) {
  return (
    c.length === 12 &&
    c.every((v) => v >= 0 && v < 360) &&
    new Set(c).size === 12 &&
    c.filter((v, i) => v > c[(i + 1) % 12]).length === 1
  );
}
export function houseOf(c: number[], longitude: number) {
  const x = wrap(longitude);
  const index = c.findIndex((a, i) => {
    const b = c[(i + 1) % 12];
    return b > a ? x >= a && x < b : x >= a || x < b;
  });
  return index + 1;
}
export function contact(
  a: Point,
  b: Point,
  x: number,
  y: number,
  quincunx = false,
  table: OrbTable = method().orbs,
  uncertainty = 0,
) {
  const m = method(),
    d = wrap(x - y),
    separation = Math.min(d, 360 - d);
  for (const aspect of quincunx
    ? [...m.majors, 'quincunx' as const]
    : m.majors) {
    const row = table[aspect],
      deviation = Math.abs(separation - row.angle);
    const orb =
      row.orb +
      uncertainty +
      (aspect === 'quincunx' ? 0 : Math.max(m.widening[a], m.widening[b]));
    if (deviation <= orb)
      return { a, b, aspect, angle: row.angle, separation, deviation, orb };
  }
  return null;
}

export function transitReading(mover: Planet, target: Point, aspect: Aspect) {
  const kb = method();
  const family = Object.keys(kb.families).find((f) =>
    kb.families[f].includes(aspect),
  );
  const pair = 'western.transit-pairs.' + mover + '-' + target + '-' + family;
  return {
    family,
    readingId: kb.rules[pair]
      ? pair
      : 'western.transits.natal-contact-' + aspect,
  };
}
