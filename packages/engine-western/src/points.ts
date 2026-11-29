import type { EphemerisFlag, WesternEphemerisPort } from '@bhava360/core';
import type { natalChart, NatalSample, WesternInput } from './index';
import { wrap } from './method';
import { refineStations, stablePosition, type Motion } from './position-window';

interface Window {
  at: number;
  times: number[];
  sample: (t: number) => NatalSample;
  precise: boolean;
}
type Reading = ReturnType<WesternEphemerisPort['longitude']>;
function checked(reading: Reading, flag: EphemerisFlag) {
  if (!Number.isFinite(reading.longitude) || !Number.isFinite(reading.speed))
    throw new RangeError('Invalid tropical point motion');
  if (reading.flag !== flag)
    throw new Error('Point ephemeris changed within chart');
  return { ...reading, longitude: wrap(reading.longitude) };
}
export function westernPoints(
  port: WesternEphemerisPort,
  input: WesternInput,
  chart: ReturnType<typeof natalChart>,
  window: Window,
) {
  const { at, precise } = window;
  const elevationM = input.elevationM ?? 0;
  const convention = {
    ...chart.convention,
    elevationM,
    defaults: {
      aspectParticipation: false,
      patternParticipation: false,
      synastryParticipation: false,
      compositeParticipation: false,
      nodeType: 'mean',
      zeroAltitudeSect: 'day',
      elevationM: 0,
      readings: 'r3-only',
    },
  } as const;
  const useHouses = chart.convention.houses.effective_system !== null;
  const canFindSect = Boolean(chart.asc && useHouses && port.solarGeometry);
  const altitude = (t: number) =>
    port.solarGeometry!(
      t,
      input.latitude,
      input.longitude,
      elevationM,
      'tropical',
    ).altitude;
  const chironCenter = port.chiron?.(at);
  function measure(t: number) {
    const { planets, frame } = window.sample(t);
    const northNode = checked(
      port.longitude(t, 'meanNode', 'tropical'),
      convention.ephemerisFlag,
    );
    const southNode = {
      ...northNode,
      longitude: wrap(northNode.longitude + 180),
    };
    const raw = t === at ? chironCenter : chironCenter && port.chiron?.(t);
    const chiron = raw && chironCenter ? checked(raw, chironCenter.flag) : null;
    const alt = canFindSect && frame ? altitude(t) : NaN;
    const sect = !Number.isFinite(alt) ? null : alt >= 0 ? 'day' : 'night';
    const direction = sect === 'day' ? 1 : -1;
    const fortune =
      sect && frame
        ? {
            longitude: wrap(
              frame.ascendant +
                direction * (planets.moon.longitude - planets.sun.longitude),
            ),
            speed:
              frame.ascendantSpeed +
              direction * (planets.moon.speed - planets.sun.speed),
          }
        : null;
    return {
      northNode,
      southNode,
      chiron,
      fortune,
      sect,
      frame,
      // A polar grazing event can cross the horizon and return between grid samples.
      altitudeRate: sect
        ? altitude(t + 1 / 86400) - altitude(t - 1 / 86400)
        : undefined,
    };
  }
  const cache = new Map<number, ReturnType<typeof measure>>();
  function sample(t: number) {
    let value = cache.get(t);
    if (!value) {
      value = measure(t);
      cache.set(t, value);
    }
    return value;
  }
  type Row = ReturnType<typeof measure>;
  const rates: ((s: Row) => number | undefined)[] = [(s) => s.altitudeRate];
  for (const key of ['northNode', 'southNode', 'chiron', 'fortune'] as const) {
    rates.push((s) => s[key]?.speed);
    if (useHouses)
      for (let i = 0; i < 12; i++)
        rates.push((s) => {
          const p = s[key];
          return s.frame && p ? p.speed - s.frame.cuspSpeeds[i] : undefined;
        });
  }
  const times = window.times.sort((a, b) => a - b);
  for (let i = 1; i < times.length; i++) {
    const a = times[i - 1],
      b = times[i];
    refineStations(a, b, sample(a), sample(b), sample, rates);
  }
  const center = sample(at),
    rows = [...cache.values()];
  const houses =
    useHouses &&
    rows.every(
      (s) =>
        s.frame &&
        (convention.houses.effective_system !== 'whole-sign' ||
          Math.floor(s.frame.ascendant / 30) ===
            Math.floor(center.frame!.ascendant / 30)),
    );
  function position(p: Motion, get: (s: Row) => Motion) {
    return stablePosition(p, center.frame, rows, get, precise, houses);
  }
  const computed = 'computed' as const,
    unknown = 'unknown' as const;
  function fortune() {
    if (
      !center.fortune ||
      !houses ||
      !chart.asc ||
      !center.frame ||
      rows.some(
        (s) =>
          !s.frame ||
          Math.floor(s.frame.ascendant / 30) !==
            Math.floor(center.frame!.ascendant / 30) ||
          !s.fortune ||
          s.sect !== center.sect,
      )
    )
      return {
        convention,
        status: unknown,
        reason: 'ascendant-or-sect-unavailable',
      };
    const { longitude, sign, house } = position(
      center.fortune,
      (s) => s.fortune!,
    );
    return {
      convention,
      status: computed,
      sect: center.sect,
      longitude,
      sign,
      house,
    };
  }
  return {
    northNode: {
      convention,
      status: computed,
      ...position(center.northNode, (s) => s.northNode),
    },
    southNode: {
      convention,
      status: computed,
      ...position(center.southNode, (s) => s.southNode),
    },
    fortune: fortune(),
    chiron:
      center.chiron && rows.every((s) => s.chiron)
        ? {
            convention: { ...convention, ephemerisFlag: center.chiron.flag },
            status: computed,
            ...position(center.chiron, (s) => s.chiron!),
          }
        : { convention, status: unknown, reason: 'ephemeris-data-unavailable' },
  };
}
