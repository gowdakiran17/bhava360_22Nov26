import type { EngineModule, WesternEphemerisPort } from '@bhava360/core';
import {
  directionWindow,
  tropicalMotion,
  type DirectionWindowInput,
} from './direction-window';
import { createWesternEngine } from './index';
import { method, wrap, type Planet } from './method';
import { motionGrid } from './transit-solver';
import { timedContacts, type TimedContact } from './timed-contacts';

function calculate(port: WesternEphemerisPort, input: DirectionWindowInput) {
  const { natal, start, end, birth, year } = directionWindow(port, input);
  const kb = method(),
    orb = kb.solarArcOrb;
  const convention = {
    ...natal.convention,
    mapping: 'day-for-a-year',
    daysPerYear: year,
    orb,
    defaults: {
      movers: 'natal-planets',
      targets: 'natal-planets',
      angles: 'excluded',
      perPlanetReadings: false,
    },
  };
  const contacts: TimedContact[] = [];
  const natalSun = natal.positions.sun.longitude;
  if (natalSun !== null) {
    const sun = tropicalMotion(port, 'sun', convention.ephemerisFlag);
    function arc(t: number) {
      const p = sun(birth + (t - birth) / year);
      return {
        longitude: wrap(p.longitude - natalSun!),
        speed: p.speed / year,
      };
    }
    // Every directed planet advances by the same arc and has the same stations.
    const grid = motionGrid(arc, start, end, 30);
    const targets: [Planet, number][] = [];
    for (const p of kb.planets) {
      const longitude = natal.positions[p].longitude;
      if (longitude !== null) targets.push([p, longitude]);
    }
    for (const [body, longitude] of targets) {
      const at = (t: number) => {
        const a = arc(t);
        return { longitude: wrap(longitude + a.longitude), speed: a.speed };
      };
      contacts.push(
        ...timedContacts(
          body,
          targets,
          kb.majors,
          orb.degrees,
          at,
          grid,
          start,
        ),
      );
    }
  }
  return { admin: { convention, contacts } };
}

export type SolarArcResult = ReturnType<typeof calculate>;
export function createWesternSolarArcEngine(port: WesternEphemerisPort) {
  return {
    id: 'western-solar-arc',
    featureFlag: 'engine.western.solar-arc',
    namespace: 'western',
    screens: ['lifeAreas'],
    inputs: [
      ...createWesternEngine(port).inputs,
      'windowStartUtc',
      'windowEndUtc',
    ],
    factsSchema: { admin: 'Dated directed-to-natal planet contacts' },
    computeFacts: (input: DirectionWindowInput) => calculate(port, input),
  } satisfies EngineModule<DirectionWindowInput, SolarArcResult>;
}
