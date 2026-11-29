import {
  localDayBounds,
  utcAtJulianDay,
  type EngineModule,
  type WesternEphemerisPort,
} from '@bhava360/core';
import {
  directionWindow,
  tropicalMotion,
  type DirectionWindowInput,
} from './direction-window';
import { createWesternEngine, eventChart, type natalChart } from './index';
import {
  motionGrid,
  signed,
  solvePasses,
  toleranceDays,
} from './transit-solver';

export interface ReturnInput extends DirectionWindowInput {
  targetYear?: number;
  returnLocation?: { latitude: number; longitude: number };
}
function solarChart(
  port: WesternEphemerisPort,
  input: ReturnInput,
  natal: ReturnType<typeof natalChart>,
  instantUtc: string,
) {
  const location = input.returnLocation;
  const chart = eventChart(
    port,
    {
      ...input,
      ...location,
      birthInstantUtc: instantUtc,
      timeZone: 'UTC',
      timePrecision: 'exact',
    },
    !!location,
  );
  const planets = Object.fromEntries(
    Object.entries(chart.positions).map(([body, p]) => [
      body,
      {
        longitude: p.longitude,
        sign: p.sign,
        speed: p.speed,
        retrograde: p.retrograde,
        ...(location ? { house: p.house } : {}),
      },
    ]),
  );
  return {
    instantUtc,
    positions: planets,
    ...(location
      ? {
          houses: chart.convention.houses,
          cusps: chart.cusps,
          asc: chart.asc,
          mc: chart.mc,
          comparison: {
            asc: { natal: natal.asc, returned: chart.asc },
            mc: { natal: natal.mc, returned: chart.mc },
            sunHouse: {
              natal: natal.positions.sun.house,
              returned: chart.positions.sun.house,
            },
          },
        }
      : {}),
  };
}

function calculate(port: WesternEphemerisPort, input: ReturnInput) {
  const { natal, start, end, birth, year } = directionWindow(port, input);
  const { targetYear, returnLocation } = input;
  if (targetYear !== undefined && !Number.isSafeInteger(targetYear))
    throw new RangeError('Expected an integer anniversary year');
  if (
    returnLocation &&
    (!Number.isFinite(returnLocation.latitude) ||
      Math.abs(returnLocation.latitude) > 90 ||
      !Number.isFinite(returnLocation.longitude) ||
      Math.abs(returnLocation.longitude) > 180)
  )
    throw new RangeError('Invalid return location');
  const birthYear = Number(
    localDayBounds(input.birthInstantUtc, input.timeZone).date.split('-')[0],
  );
  const convention = {
    zodiac: natal.convention.zodiac,
    ephemerisFlag: natal.convention.ephemerisFlag,
    timePrecision: input.timePrecision,
    mapping: 'exact tropical longitude recurrence',
    toleranceDays,
    orb: null,
    defaults: { location: 'explicit-only', orb: 'none', moonReturn: false },
  };
  const events: {
    jd: number;
    body: 'sun' | 'mars';
    instantUtc: string;
    direction: 'direct' | 'retrograde' | 'stationary';
  }[] = [];
  for (const body of ['sun', 'mars'] as const) {
    const longitude = natal.positions[body].longitude;
    if (longitude === null) continue;
    const at = tropicalMotion(port, body, convention.ephemerisFlag);
    // The solar arc is monotone. Splitting Mars at its stations preserves repeat passes.
    const grid = motionGrid(at, start, end, body === 'sun' ? 30 : 4);
    for (const pass of solvePasses(
      (t) => signed(at(t).longitude - longitude),
      grid,
      0,
    )) {
      for (const jd of pass.exact) {
        if (jd <= birth + toleranceDays) continue;
        // Assign the solar crossing to its nearest anniversary, even at a year boundary.
        if (
          body === 'sun' &&
          targetYear !== undefined &&
          birthYear + Math.round((jd - birth) / year) !== targetYear
        )
          continue;
        const speed = at(jd).speed;
        events.push({
          jd,
          body,
          instantUtc: utcAtJulianDay(jd),
          direction:
            Math.abs(speed) < 1e-9
              ? 'stationary'
              : speed < 0
                ? 'retrograde'
                : 'direct',
        });
      }
    }
  }
  // Julian-day comparison also handles ISO instants with different fractional precision.
  const returns = events
    .sort((a, b) => a.jd - b.jd)
    .map(({ jd, ...event }) => event);
  const solar = returns.find((r) => r.body === 'sun');
  return {
    admin: {
      convention,
      returns,
      returnChart: solar
        ? solarChart(port, input, natal, solar.instantUtc)
        : null,
    },
  };
}
export type WesternReturnResult = ReturnType<typeof calculate>;
export function createWesternReturnEngine(port: WesternEphemerisPort) {
  return {
    id: 'western-returns',
    featureFlag: 'engine.western.returns',
    namespace: 'western',
    screens: ['lifeAreas'],
    inputs: [
      ...createWesternEngine(port).inputs,
      'windowStartUtc',
      'windowEndUtc',
      'returnLocation',
      'targetYear',
    ],
    factsSchema: {
      admin: 'Solar and Mars return instants and selected solar return chart',
    },
    computeFacts: (input: ReturnInput) => calculate(port, input),
  } satisfies EngineModule<ReturnInput, WesternReturnResult>;
}
