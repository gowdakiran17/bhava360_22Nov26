import { conditional, type ConditionalSystem } from './conditional';
import { kalachakra, type WheelInput } from './kalachakra';
import { computeAshtottari } from './ashtottari';
import {
  birthEpoch,
  utcAtJulianDay,
  type EngineModule,
  type EphemerisPort,
  type EphemerisFlag,
  type Precision,
  type ZonedClock,
} from '@bhava360/core';
import { loadCatalogue, type Nakshatra } from './catalogue';
import { computeVargas, type Longitudes } from './vargas';

const planets = [
  'sun',
  'moon',
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
] as const;
type Graha = (typeof planets)[number] | 'rahu' | 'ketu';
export interface VedicInput {
  birthInstantUtc: string;
  latitude: number;
  longitude: number;
  timeZone: string;
  timePrecision: Precision;
  nodeType?: 'mean' | 'true';
}
interface Position {
  longitude: number;
  sign: number;
  house: number | null;
  nakshatra: Nakshatra;
  pada: number;
}
interface Motion extends Position {
  speed: number;
  retrograde: boolean;
}
export interface VedicFacts {
  vargas: ReturnType<typeof computeVargas>;
  workingInstantUtc: string;
  julianDayUt: number;
  ayanamsa: number;
  lagna: Position | null;
  grahas: Record<Graha, Motion>;
  convention: {
    ayanamsaId: 'lahiri';
    siderealMode: 1;
    nodeType: 'mean' | 'true';
    houseSystem: 'whole-sign';
    ephemerisFlag: EphemerisFlag;
    calendar: 'proleptic-gregorian';
    timePrecision: Precision;
  };
}

import { computeElectionYogas, computeFestivalDays, computePanchang, computePanchangTithi, type PanchangInput } from './panchang';
import { computeVimshottari, type VimshottariInput } from './vimshottari';
import { computeStrength, type StrengthInput } from './strength';
import { createNadi, type NadiAccess } from './nadi';
export { projectNadiPreview, type NadiAccess, type NadiInput } from './nadi';
export { nadiModule } from './nadi-method';
import { computeMuhurta, electionPolicy, taraBala, type MuhurtaInput } from './muhurta';
export type { MuhurtaInput };
export { projectMuhurta } from './muhurta-copy';
import { computeKp, type KpInput } from './kp';
export { projectKp, type KpInput } from './kp';
import { computePrashna, type PrashnaInput } from './prashna';
export { projectPrashna, type PrashnaInput } from './prashna';
import { createMatching, type MatchingInput } from './matching';
export { projectMatching, type MatchingInput } from './matching';
import { computeGochara, type GocharaInput } from './gochara';
export type { GocharaInput };
export { projectGochara } from './gochara-copy';
import { loadJaimini } from './jaimini-catalogue';
export { projectJaiminiReference } from './jaimini-catalogue';
import { computeJaimini, type JaiminiInput } from './jaimini';
import { computeChara, type CharaInput } from './chara';
import { computeYogini, type YoginiInput } from './yogini';
export type {
  JaiminiInput,
  CharaInput,
  YoginiInput,
  PanchangInput,
  VimshottariInput,
  StrengthInput,
};
export function createVedicEngine(port: EphemerisPort, access?: NadiAccess) {
  const catalogue = loadCatalogue();
  const jaimini = loadJaimini();
  const { nakshatras, methods } = catalogue;
  const engine = {
    computeMoonPadaWindow(input: VedicInput) {
      if (input.timePrecision === 'unknown') return null;
      const epoch = birthEpoch(input.birthInstantUtc, input.timeZone, input.timePrecision);
      const quarterAt = (jd: number) => Math.floor(port.longitude(jd, 'moon', 'lahiri').longitude * 3 / 10);
      const quarter = quarterAt(epoch.jdUt);
      function boundary(direction: -1 | 1) {
        let inside = epoch.jdUt;
        let outside = inside + direction * 0.5;
        while (quarterAt(outside) === quarter) outside += direction * 0.5;
        while (Math.abs(outside - inside) > 1 / 86400) {
          const middle = (inside + outside) / 2;
          if (quarterAt(middle) === quarter) inside = middle;
          else outside = middle;
        }
        return (inside + outside) / 2;
      }
      const from = boundary(-1);
      const to = boundary(1);
      return { from: utcAtJulianDay(from), to: utcAtJulianDay(to), nearBoundary: Math.min(epoch.jdUt - from, to - epoch.jdUt) <= 1 / 24 };
    },
    computePrashna(input: PrashnaInput): ReturnType<typeof computePrashna> {
      return computePrashna(
        port,
        catalogue,
        engine.computeFacts,
        input,
        access?.audience === 'admin',
      );
    },
    computeKp: (input: KpInput) =>
      computeKp(
        port,
        input,
        Number(catalogue.periods.year_days[catalogue.periods.default_year]),
      ),
    computeNadi: createNadi(port, catalogue, access),
    compareBirthStar(birthStar: Nakshatra, starId: string) {
      const star = nakshatras.find(candidate => candidate.id === starId);
      return star ? taraBala(star.number, birthStar.number, electionPolicy(catalogue)).direction : null;
    },
    computeMuhurta: (input: MuhurtaInput) =>
      computeMuhurta(port, catalogue, input),
    computeMatching(
      input: MatchingInput,
    ): ReturnType<ReturnType<typeof createMatching>> {
      return matching(input);
    },
    computeGochara: (input: GocharaInput) =>
      computeGochara(port, catalogue, input),
    computeJaimini(input: JaiminiInput): ReturnType<typeof computeJaimini> {
      const p = input.timePrecision;
      const timePrecision =
        p === 'unknown'
          ? 'unknown'
          : p === 'exact' || p === 'known'
            ? 'known'
            : 'approximate';
      // A missing Lagna suppresses house facts. Only a truly unknown instant uses working noon.
      const chart = engine.computeFacts({ ...input, timePrecision });
      return computeJaimini(port, catalogue, jaimini, chart, input);
    },
    computeStrength(input: StrengthInput): ReturnType<typeof computeStrength> {
      return computeStrength(
        port,
        catalogue,
        engine.computeFacts(input),
        input,
      );
    },
    computeAshtottari: (input: VedicInput) => computeAshtottari(port, catalogue, input),
    computeYogini: (input: YoginiInput) =>
      computeYogini(port, catalogue, input),
    computeConditional: (input: VedicInput, system: ConditionalSystem) =>
      access?.audience === 'admin' ? conditional(port, catalogue, input, system) : null,
    computeKalachakra: (input: WheelInput) => kalachakra(port, catalogue, input, access?.audience === 'admin'),
    computeNarayana: (input: CharaInput) => computeChara(port, catalogue, input, 'narayana'),
    computeChara: (input: CharaInput) => computeChara(port, catalogue, input),
    computeFestivalDays: (place: Omit<PanchangInput, 'instantUtc'>, instants: readonly string[]) =>
      computeFestivalDays(port, catalogue, place, instants),
    nextEclipses: (jdUt: number, latitude: number, longitude: number) => port.nextEclipses?.(jdUt, latitude, longitude) ?? null,
    computeElectionYogas: (input: PanchangInput) => computeElectionYogas(port, catalogue, input),
    computePanchang: (input: PanchangInput) =>
      computePanchang(port, catalogue, input),
    computePanchangTithi: (input: PanchangInput) =>
      computePanchangTithi(port, catalogue, input),
    computeVimshottari: (input: VimshottariInput) =>
      computeVimshottari(port, catalogue, input),
    id: 'vedic',
    inputs: [
      'birthInstantUtc',
      'latitude',
      'longitude',
      'timeZone',
      'timePrecision',
      'nodeType',
    ],
    factsSchema: {
      workingInstantUtc: 'ISO UTC',
      julianDayUt: 'days',
      ayanamsa: 'degrees',
      lagna: 'Position | null',
      grahas: 'Record<Graha, Motion>',
      vargas: 'Divisional charts by D-number with access and stability',
      convention: 'VedicFacts.convention',
    },
    screens: ['home', 'panchang'],
    namespace: 'vedic',
    featureFlag: 'engine.vedic',
    computeFacts(input: VedicInput, _clock?: ZonedClock): VedicFacts {
      const { latitude, longitude, timePrecision, nodeType = 'mean' } = input;
      if (
        !Number.isFinite(latitude) ||
        Math.abs(latitude) >= 90 ||
        !Number.isFinite(longitude) ||
        Math.abs(longitude) > 180 ||
        !['known', 'approximate', 'unknown'].includes(timePrecision) ||
        !['mean', 'true'].includes(nodeType)
      )
        throw new RangeError('Invalid birthplace or convention');
      const { utc, jdUt } = birthEpoch(
        input.birthInstantUtc,
        input.timeZone,
        timePrecision,
      );
      const nodeOrbit = nodeType === 'mean' ? 'meanNode' : 'trueNode';
      function measure(at: number) {
        const node = port.longitude(at, nodeOrbit, 'lahiri');
        const measurements = {} as Record<Graha, typeof node>;
        for (const planet of planets) {
          const body = port.longitude(at, planet, 'lahiri');
          if (body.flag !== node.flag)
            throw new Error('Mixed ephemerides in one chart');
          measurements[planet] = body;
        }
        measurements.rahu = node;
        measurements.ketu = {
          ...node,
          longitude: (node.longitude + 180) % 360,
        };
        const asc =
          timePrecision === 'unknown'
            ? null
            : port.ascendant(at, latitude, longitude, 'lahiri');
        const longitudes = { lagna: asc } as Longitudes;
        for (const g of Object.keys(measurements) as Graha[])
          longitudes[g] = measurements[g].longitude;
        return { measurements, longitudes, flag: node.flag };
      }
      const central = measure(jdUt);
      const asc = central.longitudes.lagna;
      const risingSign = asc === null ? null : Math.floor(asc / 30);
      function position(degrees: number): Position {
        if (!(degrees >= 0 && degrees < 360))
          throw new RangeError('Expected longitude in [0, 360)');
        const sign = Math.floor(degrees / 30);
        const quarter = Math.floor((degrees * 3) / 10);
        return {
          longitude: degrees,
          sign: sign + 1,
          house:
            risingSign === null ? null : ((sign - risingSign + 12) % 12) + 1,
          nakshatra: { ...nakshatras[Math.floor(quarter / 4)] },
          pada: (quarter % 4) + 1,
        };
      }
      const grahas = {} as Record<Graha, Motion>;
      for (const g of Object.keys(central.measurements) as Graha[]) {
        const { longitude, speed } = central.measurements[g];
        grahas[g] = { ...position(longitude), speed, retrograde: speed < 0 };
      }
      const observations = new Map<number, ReturnType<typeof measure>>([
        [jdUt, central],
      ]);
      function observe(at: number) {
        const cached = observations.get(at);
        if (cached) return cached;
        const sample = measure(at);
        if (sample.flag !== central.flag)
          throw new Error('Ephemeris changed inside the sensitivity window');
        observations.set(at, sample);
        return sample;
      }
      // A station can cross a boundary twice between adjacent observations.
      // Locate the turning point by the sign of the longitude speed.
      let start = jdUt - 300 / 86400;
      for (let seconds = -270; seconds <= 300; seconds += 30) {
        const end = jdUt + seconds / 86400;
        const left = observe(start).measurements;
        const right = observe(end).measurements;
        for (const g of [...planets, 'rahu'] as const) {
          if (left[g].speed * right[g].speed >= 0) continue;
          let lo = start,
            hi = end;
          while ((hi - lo) * 86400 > 0.001) {
            const mid = (lo + hi) / 2;
            if (mid === lo || mid === hi) break;
            if (observe(mid).measurements[g].speed < 0 === left[g].speed < 0)
              lo = mid;
            else hi = mid;
          }
        }
        start = end;
      }
      const samples = [...observations]
        .sort(([a], [b]) => a - b)
        .map(([, sample]) => sample.longitudes);
      return {
        vargas: computeVargas(
          methods,
          central.longitudes,
          samples,
          central.flag,
          timePrecision,
        ),
        workingInstantUtc: utc,
        julianDayUt: jdUt,
        ayanamsa: port.lahiriAyanamsa(jdUt),
        lagna: asc === null ? null : position(asc),
        grahas,
        convention: {
          ayanamsaId: 'lahiri',
          siderealMode: 1,
          nodeType,
          houseSystem: 'whole-sign',
          calendar: 'proleptic-gregorian',
          ephemerisFlag: central.flag,
          timePrecision,
        },
      };
    },
  } satisfies EngineModule<VedicInput, VedicFacts> & {
    computeMoonPadaWindow(input: VedicInput): { from: string; to: string; nearBoundary: boolean } | null;
    computePrashna(input: PrashnaInput): ReturnType<typeof computePrashna>;
    computeKp(input: KpInput): ReturnType<typeof computeKp>;
    computeNadi: ReturnType<typeof createNadi>;
    compareBirthStar(birthStar: Nakshatra, starId: string): ReturnType<typeof taraBala>['direction'] | null;
    computeMuhurta(input: MuhurtaInput): ReturnType<typeof computeMuhurta>;
    computeMatching: ReturnType<typeof createMatching>;
    computeGochara(input: GocharaInput): ReturnType<typeof computeGochara>;
    computeJaimini(input: JaiminiInput): ReturnType<typeof computeJaimini>;
    computeStrength(input: StrengthInput): ReturnType<typeof computeStrength>;
    computeAshtottari(input: VedicInput): ReturnType<typeof computeAshtottari>;
    computeConditional(input: VedicInput, system: ConditionalSystem): ReturnType<typeof conditional>;
    computeKalachakra(input: WheelInput): ReturnType<typeof kalachakra>;
    computeNarayana(input: CharaInput): ReturnType<typeof computeChara>;
    computeYogini(input: YoginiInput): ReturnType<typeof computeYogini>;
    computeChara(input: CharaInput): ReturnType<typeof computeChara>;
    computeFestivalDays(place: Omit<PanchangInput, 'instantUtc'>, instants: readonly string[]): ReturnType<typeof computeFestivalDays>;
    nextEclipses(jdUt: number, latitude: number, longitude: number): ReturnType<NonNullable<import('@bhava360/core').EphemerisPort['nextEclipses']>> | null;
    computeElectionYogas(input: PanchangInput): ReturnType<typeof computeElectionYogas>;
    computePanchang(input: PanchangInput): ReturnType<typeof computePanchang>;
    computePanchangTithi(input: PanchangInput): ReturnType<typeof computePanchangTithi>;
    computeVimshottari(
      input: VimshottariInput,
    ): ReturnType<typeof computeVimshottari>;
  };
  const matching = createMatching(port, catalogue, engine.computeFacts);
  return engine;
}

export {
  createVedicRelocationEngine,
  projectVedicRelocation,
  type VedicRelocationInput,
} from './relocation';

export { createVedicDoshaEngine, projectVedicDoshas } from './doshas';

export { createVedicAvasthaEngine, projectVedicAvasthas } from './avasthas';
export { createVedicUpagrahaEngine } from './upagrahas';
export { createVedicSpecialLagnaEngine } from './special-lagnas';
export {
  createVedicDashaWindowEngine,
  type DashaWindowInput,
} from './dasha-window';
export { projectVedicDashaWindow } from './dasha-window-copy';
export { createVedicTodayEngine, projectVedicToday, projectVedicTodayWindows, type VedicTodayInput } from './vedic-today';
export { createVedicWeekEngine, projectVedicWeek } from './vedic-week';
export { createVedicMonthEngine, projectVedicMonth, solarIngressDates } from './vedic-month';
export { createVedicTransitAreaEngine, projectVedicTransitAreas, type VedicTransitAreaInput } from './transit-areas';
export {createVedicNatalReadingEngine,type NatalMatch} from './natal-readings';
