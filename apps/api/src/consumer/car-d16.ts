import type { ClassicalPlanet, EphemerisPort } from '@bhava360/core';
import { kbJson } from '@bhava360/core/kb-json';
import type { VedicFacts } from '@bhava360/engine-vedic';
import { carSigns, type CarBand } from './car-reading';

export const d16Gate = { coreWindowMin: 5, f3LagnaWindowMin: 2 } as const;
const partWidth = 30 / 16;
const part = (longitude: number) => Math.floor((longitude % 30) / partWidth) + 1;
const house = (sign: number, rising: number) => (sign - rising + 12) % 12 + 1;

export function d16Sign(longitude: number): number {
  if (!Number.isFinite(longitude)) throw new RangeError('Invalid D16 longitude');
  let degrees = longitude % 360;
  if (degrees < 0) degrees += 360;
  const modality = Math.floor(degrees / 30) % 3;
  return (modality * 4 + part(degrees) - 1) % 12 + 1;
}

type Dignity = 'own' | 'exalted' | 'friendly' | 'neutral' | 'enemy' | 'debilitated' | 'relieved';
export type ComfortTone = 'good' | 'neutral' | 'strained';
type Planet = ClassicalPlanet;
type Contact = 'venus' | 'fourth' | 'both';
export type ComfortModifier = { planet: 'mars' | 'saturn'; contact: Contact }[];
export type ComfortCheck =
  | { factor: 1 | 2; planet: Planet; tone: ComfortTone; dignity: Dignity }
  | { factor: 3; tone: ComfortTone };
export type VehicleComfort =
  | { state: 'hidden'; band: null; checks: []; venusIsFourthLord: boolean; modifier: []; hiddenReason: 'approximate_time' | 'unstable_core' }
  | { state: 'shown'; band: CarBand; checks: ComfortCheck[]; venusIsFourthLord: boolean; modifier: ComfortModifier; hiddenReason: null };

function reference() {
  const { resources, rules } = kbJson('admin/vedic');
  const signs = resources['vedic/signs/catalog.yaml'].signs as { id: string; lord: Planet }[];
  const dignities = resources['vedic/dignity/sign-dignities.yaml'].grahas as Record<Planet, {
    exaltation: string; debilitation: string;
  }>;
  const relationships = (planet: Planet) => rules['vedic.planets.' + planet].rule.graha.natural_friendships as {
    friends: Planet[]; enemies: Planet[];
  };
  return { signs, dignities, relationships };
}

export function d16NeechaBhanga(planet: Planet, facts: VedicFacts): boolean {
  const { signs, dignities } = reference();
  const { lagna } = facts;
  if (!lagna) return false;
  const { exaltation, debilitation } = dignities[planet];
  return signs.filter(sign => sign.id === exaltation || sign.id === debilitation).some(({ lord }) =>
    [lagna.sign, facts.grahas.moon.sign].some(angle =>
      [1, 4, 7, 10].includes(house(facts.grahas[lord].sign, angle))));
}

export function d16Dignity(planet: Planet, sign: number, facts: VedicFacts) {
  const { signs, dignities, relationships } = reference();
  const { id, lord } = signs[sign - 1];
  const { exaltation, debilitation } = dignities[planet];
  const { friends, enemies } = relationships(planet);
  const enemy = enemies.includes(lord);
  const cancelled = id === debilitation && d16NeechaBhanga(planet, facts);
  const unrelieved = id === debilitation && !cancelled;
  let dignity: Dignity = 'neutral';
  if (unrelieved) dignity = 'debilitated';
  else if (enemy) dignity = 'enemy';
  else if (cancelled) dignity = 'relieved';
  else if (id === exaltation) dignity = 'exalted';
  else if (lord === planet) dignity = 'own';
  else if (friends.includes(lord)) dignity = 'friendly';
  const protectedDignity = dignity === 'own' || dignity === 'exalted';
  const tone: ComfortTone = unrelieved || enemy ? 'strained' : protectedDignity || dignity === 'friendly' ? 'good' : 'neutral';
  return { dignity, tone, protectedDignity, cancelled, unrelieved };
}

export function d16Band({ first, second, support, modifier, unrelieved }: {
  first: ComfortTone; second?: ComfortTone; support?: ComfortTone; modifier: boolean; unrelieved: boolean;
}): CarBand {
  if (second === undefined) {
    if (first === 'strained' && modifier) return 'take_care';
    return first === 'good' && support !== 'strained' ? 'supportive' : 'steady';
  }
  if (first === 'good' && second === 'good' && !unrelieved) return 'supportive';
  if ((first === 'strained' || second === 'strained') &&
      (first === second || modifier)) return 'take_care';
  return 'steady';
}

type Birthplace = { latitude: number; longitude: number };
type AscendantPort = Pick<EphemerisPort, 'ascendant'>;

export function evaluateCarD16(facts: VedicFacts | null, birthplace: Birthplace, port: AscendantPort | null): {
  comfort: VehicleComfort | null; trace: string[];
} {
  if (!facts?.lagna || facts.convention.timePrecision === 'unknown') {
    return { comfort: null, trace: ['D16 gate: birth time unknown.'] };
  }
  const { signs } = reference();
  const fourth = signs[(facts.lagna.sign + 2) % 12].lord;
  const venusIsFourthLord = fourth === 'venus';
  function hidden(hiddenReason: Extract<VehicleComfort, { state: 'hidden' }>['hiddenReason']): VehicleComfort {
    return { state: 'hidden', band: null, checks: [], venusIsFourthLord, modifier: [], hiddenReason };
  }
  if (facts.convention.timePrecision !== 'known') {
    return { comfort: hidden('approximate_time'), trace: ['D16 gate: birth time is approximate or rounded.'] };
  }

  const d16 = facts.vargas.D16.positions;
  const rising = d16.lagna!.sign;
  const lagnaLord = signs[rising - 1].lord;
  const vehicleLord = signs[(rising + 2) % 12].lord;
  const samples = Array.from({ length: d16Gate.f3LagnaWindowMin * 4 + 1 }, (_, index) =>
    index / 2 - d16Gate.f3LagnaWindowMin).map(offset => ({
    offset,
    sign: offset === 0 ? rising : port && d16Sign(port.ascendant(
      facts.julianDayUt + offset / 1440, birthplace.latitude, birthplace.longitude, 'lahiri',
    )),
  }));
  const lagnaStable = samples.every(sample => sample.sign === rising);
  const describe = (point: Planet | 'lagna', sign: number) => {
    const degrees = point === 'lagna' ? facts.lagna!.longitude : facts.grahas[point].longitude;
    return `${point}: ${carSigns[sign - 1]} · part ${part(degrees)} (${carSigns[Math.floor(degrees / 30)]} ${(degrees % 30).toFixed(3)}°)`;
  };
  const placement = (planet: Planet) => {
    const sign = d16[planet].sign;
    const dignity = d16Dignity(planet, sign, facts);
    const position = house(sign, rising);
    // Editorial ruling (8:35 IST): difficult D16 houses strain either support lord,
    // with an exception for its own sign or exaltation. Cancellation lifts debilitation only.
    const supportTone: ComfortTone = dignity.tone === 'strained' ||
      ([6, 8, 12].includes(position) && !dignity.protectedDignity) ? 'strained' : dignity.tone;
    return { ...dignity, supportTone, trace: `${describe(planet, sign)} · ${dignity.dignity} · D16 house ${position} · neecha-bhanga: ${dignity.cancelled ? 'yes' : 'no'}` };
  };
  const venus = placement('venus');
  const lord = placement(fourth);
  const firstSupport = placement(lagnaLord);
  const secondSupport = placement(vehicleLord);
  const support: ComfortTone = [firstSupport, secondSupport].some(p => p.supportTone === 'strained') ? 'strained'
    : firstSupport.supportTone === 'good' && secondSupport.supportTone === 'good' ? 'good' : 'neutral';
  const coreStable = !d16.venus.unstable && !d16[fourth].unstable;
  const trace = [
    describe('lagna', rising),
    `D16 lagna gate (±${d16Gate.f3LagnaWindowMin} min): ${samples.map(sample => `${sample.offset} min ${sample.sign ? carSigns[sample.sign - 1] : 'unavailable'}`).join(', ')}.`,
    ...(!lagnaStable ? ['D16 lagna is unstable. Factor 3 omitted.'] : []),
    `Venus: ${venus.trace}.`,
    venusIsFourthLord ? 'Venus also rules the D1 4th house and is counted once.' : `D1 4th lord: ${lord.trace}.`,
    `D16 lagna lord: ${firstSupport.trace} · ${firstSupport.supportTone}.`,
    `D16 4th lord: ${secondSupport.trace} · ${secondSupport.supportTone}.`,
    `D16 core gate (±${d16Gate.coreWindowMin} min): Venus ${d16.venus.unstable ? 'unstable' : 'stable'}, D1 4th lord ${d16[fourth].unstable ? 'unstable' : 'stable'}.`,
  ];
  if (!coreStable) return { comfort: hidden('unstable_core'), trace };
  const modifier: ComfortModifier = [];
  for (const planet of ['mars', 'saturn'] as const) {
    const sign = d16[planet].sign;
    const withVenus = sign === d16.venus.sign;
    const withFourth = !venusIsFourthLord && sign === d16[fourth].sign;
    if (withVenus || withFourth) modifier.push({ planet, contact: withVenus && withFourth ? 'both' : withVenus ? 'venus' : 'fourth' });
  }
  const checks: ComfortCheck[] = [{ factor: 1, planet: 'venus', tone: venus.tone, dignity: venus.dignity }];
  if (!venusIsFourthLord) checks.push({ factor: 2, planet: fourth, tone: lord.tone, dignity: lord.dignity });
  if (lagnaStable) checks.push({ factor: 3, tone: support });
  // A conjunction can reinforce the strain of the core factor it contacts.
  // A conjunction with the other core planet remains a note in that reading.
  const modifierOnStrain = modifier.some(({ contact }) =>
    (contact !== 'fourth' && venus.tone === 'strained') ||
    (contact !== 'venus' && lord.tone === 'strained'));
  const band = d16Band({
    first: venus.tone, second: venusIsFourthLord ? undefined : lord.tone,
    support: lagnaStable ? support : undefined, modifier: modifierOnStrain,
    unrelieved: venus.unrelieved || lord.unrelieved || (lagnaStable && (firstSupport.unrelieved || secondSupport.unrelieved)),
  });
  trace.push(
    `Modifier: ${modifier.map(({ planet, contact }) => `${describe(planet, d16[planet].sign)} with ${contact}`).join('; ') || 'none'}.`,
    `Vehicle comfort: ${band}.`,
  );
  return { comfort: { state: 'shown', band, checks, venusIsFourthLord, modifier, hiddenReason: null }, trace };
}
