import {
  birthEpoch,
  localDayBounds,
  type EngineModule,
  type EphemerisFlag,
  type Precision,
  type TropicalHouses,
  type WesternEphemerisPort,
} from '@bhava360/core';
import {
  contact,
  houseOf,
  method,
  signs,
  validCusps,
  wrap,
  type HouseSystem,
  type Planet,
  type Point,
} from './method';
export { projectWestern } from './projection';
type TimePrecision = Precision | 'exact' | '±5 min' | '±15 min' | '±1 h';
export interface WesternInput {
  birthInstantUtc: string;
  latitude: number;
  longitude: number;
  timeZone: string;
  timePrecision: TimePrecision;
  houseSystem?: HouseSystem;
  includeQuincunx?: boolean;
}
interface Motion {
  longitude: number;
  speed: number;
}
interface Sample {
  planets: Record<Planet, Motion>;
  frame: TropicalHouses | null;
}
const minutes = {
  known: 2,
  exact: 2,
  approximate: 15,
  '±5 min': 5,
  '±15 min': 15,
  '±1 h': 60,
};
export function natalInterval(
  epoch: ReturnType<typeof birthEpoch>,
  zone: string,
  timePrecision: TimePrecision,
) {
  const unknown = timePrecision === 'unknown';
  const day = localDayBounds(epoch.utc, zone);
  const radius = unknown ? 0 : minutes[timePrecision] / 1440;
  const lo = unknown ? day.start : epoch.jdUt - radius,
    hi = unknown ? day.end - 1 / 86400000 : epoch.jdUt + radius;
  return { lo, hi };
}
function pairwise<T>(items: readonly T[]) {
  return items.flatMap((a, i) =>
    items.slice(i + 1).map((b) => [a, b] as const),
  );
}
const sign = (degree: number) => signs[Math.floor(wrap(degree) / 30)];
function point(s: Sample, g: Point) {
  if (g === 'asc' || g === 'mc') {
    const h = s.frame;
    return h
      ? {
          longitude: g === 'asc' ? h.ascendant : h.mc,
          speed: g === 'asc' ? h.ascendantSpeed : h.mcSpeed,
        }
      : null;
  }
  return s.planets[g];
}
function valid(frame: TropicalHouses | null) {
  return frame &&
    validCusps(frame.cusps) &&
    [frame.ascendant, frame.mc].every((x) => x >= 0 && x < 360)
    ? frame
    : null;
}
type NoonContacts = Map<Point, { longitude: number; arc: number }>;
export function natalForContacts(
  port: WesternEphemerisPort,
  input: WesternInput,
) {
  const noon: NoonContacts = new Map();
  const chart = calculate(port, input, noon).admin;
  return { chart, noon };
}
function calculate(
  port: WesternEphemerisPort,
  input: WesternInput,
  noon?: NoonContacts,
) {
  const kb = method(),
    { latitude, longitude, timePrecision } = input,
    requested =
      input.houseSystem === undefined ? kb.houses.default : input.houseSystem;
  if (
    !Object.hasOwn(kb.houses.systems, requested) ||
    !Number.isFinite(latitude) ||
    Math.abs(latitude) > 90 ||
    !Number.isFinite(longitude) ||
    Math.abs(longitude) > 180
  )
    throw new RangeError('Invalid Western house system or coordinates');
  const unknown = timePrecision === 'unknown';
  if (!unknown && !Object.hasOwn(minutes, timePrecision))
    throw new RangeError('Unknown birth precision');
  const precise = timePrecision === 'known' || timePrecision === 'exact';
  const epoch = birthEpoch(
    input.birthInstantUtc,
    input.timeZone,
    unknown ? 'unknown' : 'known',
  );
  const { lo, hi } = natalInterval(epoch, input.timeZone, timePrecision);
  const useHouses = !unknown && timePrecision !== '±1 h';
  const solve = (t: number, system: HouseSystem) =>
    valid(
      port.tropicalHouses(
        t,
        latitude,
        longitude,
        kb.houses.systems[system].code,
      ),
    );
  let effective: HouseSystem | null = useHouses ? requested : null;
  let central = effective ? solve(epoch.jdUt, effective) : null;
  if (effective && !central) {
    effective =
      requested === 'placidus' || requested === 'koch' ? 'whole-sign' : null;
    central = effective ? solve(epoch.jdUt, effective) : null;
    if (!central) effective = null;
  }
  const cache = new Map<number, Sample>();
  let flag: EphemerisFlag | undefined;
  function sample(t: number) {
    let s = cache.get(t);
    if (s) return s;
    const planets = {} as Record<Planet, Motion>;
    for (const g of kb.planets) {
      const p = port.longitude(t, g, 'tropical');
      if (!Number.isFinite(p.longitude) || !Number.isFinite(p.speed))
        throw new RangeError('Invalid tropical motion');
      if (flag && flag !== p.flag)
        throw new Error('Mixed ephemerides in Western chart');
      flag = p.flag;
      planets[g] = { longitude: wrap(p.longitude), speed: p.speed };
    }
    s = {
      planets,
      frame:
        t === epoch.jdUt ? central : effective ? solve(t, effective) : null,
    };
    cache.set(t, s);
    return s;
  }
  const center = sample(epoch.jdUt);
  const points: Point[] = effective ? [...kb.planets, 'asc', 'mc'] : kb.planets;
  const pairs = pairwise(points);
  // A reversal between grid points can cross a sign, cusp or orb edge twice.
  // Test extrema of absolute motion and of the relevant relative motions.
  const rates: ((s: Sample) => number | undefined)[] = points.map(
    (g) => (s) => point(s, g)?.speed,
  );
  for (const [a, b] of pairs)
    rates.push((s) => {
      const x = point(s, a),
        y = point(s, b);
      return x && y ? x.speed - y.speed : undefined;
    });
  if (effective)
    for (const g of kb.planets)
      for (let i = 0; i < 12; i++)
        rates.push((s) =>
          s.frame ? s.planets[g].speed - s.frame.cuspSpeeds[i] : undefined,
        );
  const step = (useHouses ? 30 : 300) / 86400;
  for (let a = lo; a < hi; ) {
    const b = Math.min(hi, a + step),
      left = sample(a),
      right = sample(b);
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
    a = b;
  }
  const samples = [...cache.values()];
  if (effective && samples.some((s) => !s.frame)) effective = null;
  if (
    effective === 'whole-sign' &&
    samples.some((s) => sign(s.frame!.ascendant) !== sign(central!.ascendant))
  )
    effective = null;
  const fallback = effective !== null && effective !== requested;
  const houses = {
    requested_system: requested,
    effective_system: effective,
    effective_code: effective ? kb.houses.systems[effective].code : null,
    fallback_used: fallback,
    ...(fallback ? { labelKey: 'whole-sign-used' as const } : {}),
    admin_label: effective
      ? fallback
        ? kb.houses.fallback_labels[requested as 'placidus' | 'koch']
        : kb.houses.systems[effective].admin_label
      : null,
  };
  const convention = {
    zodiac: 'tropical' as const,
    ephemerisFlag: flag!,
    houses,
    orbProfile: kb.orbProfile,
    timePrecision,
    ...(unknown ? { timeLabel: 'birth-time-not-known' as const } : {}),
  };
  const positions = Object.fromEntries(
    kb.planets.map((g) => {
      const p = center.planets[g],
        s = sign(p.longitude),
        retro = p.speed < 0,
        h = effective ? houseOf(central!.cusps, p.longitude) : null;
      const stableSign = samples.every(
        (row) => sign(row.planets[g].longitude) === s,
      );
      const stableMotion = samples.every(
        (row) => row.planets[g].speed < 0 === retro,
      );
      if (unknown && noon && (g !== 'moon' || stableSign)) {
        // Sample offsets about noon to keep zodiac wrap and stationary extrema continuous.
        const offsets = samples.map(
          (row) => wrap(row.planets[g].longitude - p.longitude + 180) - 180,
        );
        noon.set(g, {
          longitude: p.longitude,
          arc: Math.max(...offsets) - Math.min(...offsets),
        });
      }
      return [
        g,
        {
          convention,
          longitude: precise && stableSign ? p.longitude : null,
          speed: precise && stableMotion ? p.speed : null,
          retrograde: stableMotion ? retro : null,
          sign: stableSign ? s : null,
          house:
            h !== null &&
            samples.every(
              (row) =>
                houseOf(row.frame!.cusps, row.planets[g].longitude) === h,
            )
              ? h
              : null,
        },
      ];
    }),
  );
  function angle(g: 'asc' | 'mc') {
    if (!central || samples.some((row) => !row.frame)) return null;
    const x = point(center, g)!.longitude,
      s = sign(x);
    return samples.every((row) => sign(point(row, g)!.longitude) === s)
      ? { convention, longitude: precise ? x : null, sign: s }
      : null;
  }
  const asc = angle('asc'),
    mc = angle('mc');
  const ic = mc
    ? {
        convention,
        longitude: mc.longitude === null ? null : wrap(mc.longitude + 180),
        sign: sign(central!.mc + 180),
      }
    : null;
  const aspects = pairs.flatMap(([a, b]) => {
    if (
      ((a === 'asc' || b === 'asc') && !asc) ||
      ((a === 'mc' || b === 'mc') && !mc)
    )
      return [];
    const at = (row: Sample) =>
      contact(
        a,
        b,
        point(row, a)!.longitude,
        point(row, b)!.longitude,
        input.includeQuincunx,
      );
    const hit = at(center);
    if (!hit || !samples.every((row) => at(row)?.aspect === hit.aspect))
      return [];
    return [
      {
        ...hit,
        convention,
        separation: precise ? hit.separation : null,
        deviation: precise ? hit.deviation : null,
      },
    ];
  });
  return {
    admin: {
      convention,
      workingInstantUtc: epoch.utc,
      positions,
      asc,
      mc,
      ic,
      cusps: effective && precise ? central!.cusps : null,
      aspects,
    },
  };
}
export function createWesternEngine(port: WesternEphemerisPort) {
  return {
    id: 'western',
    featureFlag: 'engine.western',
    screens: ['lifeAreas'],
    namespace: 'western',
    factsSchema: { admin: 'Tropical natal facts and conventions' },
    inputs: [
      'birthInstantUtc',
      'latitude',
      'longitude',
      'timeZone',
      'timePrecision',
      'houseSystem',
      'includeQuincunx',
    ],
    computeFacts: (input: WesternInput) => calculate(port, input),
  } satisfies EngineModule<WesternInput, ReturnType<typeof calculate>>;
}
export { createWesternTransitEngine, type TransitInput } from './transits';
export { projectWesternTransits } from './projection';
export { createWesternProgressionEngine } from './progressions';
export { projectWesternProgressions } from './projection';
export { createWesternSynastryEngine, type SynastryInput } from './synastry';
export { projectWesternSynastry } from './projection';
export { createWesternCompositeEngine, type CompositeInput } from './composite';
export { projectWesternComposite } from './projection';
export { createWesternPatternEngine } from './patterns';
export { projectWesternPatterns } from './projection';
