import {
  birthEpoch,
  calendarDate,
  utcNanoseconds,
  type EphemerisPort,
} from '@bhava360/core';
import type { VedicInput } from './index';
import { loadCatalogue } from './catalogue';
import { birthWindow, type TimePrecision, type Period } from './dasha-common';
import { computeVimshottari, periodsFromSeed } from './vimshottari';
import { dualLord } from './dual-lord';
import { loadJaimini } from './jaimini-catalogue';
import { planets, mod } from './strength-chart';

export interface DashaWindowInput extends Omit<VedicInput, 'timePrecision'> {
  timePrecision: TimePrecision;
  windowStartUtc: string;
  windowEndUtc: string;
  viewerTimeZone: string;
}
const levels = ['maha', 'antar', 'pratyantar'] as const;
type Level = (typeof levels)[number];
type Stamp = string | { month: string } | null;
export interface StablePeriod {
  level: Level;
  lord: string;
  startUtc: string;
  endUtc: string;
}
interface Active {
  level: Level;
  lord: string;
  maha: string;
  startUtc: Stamp;
  endUtc: Stamp;
  clipped: boolean;
}
type Focus = Record<
  string,
  {
    frame: 'lagna' | 'moon';
    owned: number[];
    occupied: number | null;
    areas: string[];
  }
>;
interface Boundary {
  level: Level;
  atUtc: Exclude<Stamp, null>;
  fromLord: string;
  toLord: string;
}

function byLevel(tree: Period[], fine: boolean) {
  const rows: Record<Level, { p: Period; maha: string }[]> = {
    maha: [],
    antar: [],
    pratyantar: [],
  };
  for (const major of tree) {
    const maha = major.lord;
    rows.maha.push({ p: major, maha });
    for (const antar of major.children ?? []) {
      rows.antar.push({ p: antar, maha });
      if (fine)
        for (const p of antar.children ?? []) rows.pratyantar.push({ p, maha });
    }
  }
  return rows;
}
export function createVedicDashaWindowEngine(
  port: EphemerisPort,
  kb = loadCatalogue(),
) {
  const method = loadJaimini();
  const signs: { id: string; lord: string }[] =
    kb.resources['vedic/signs/catalog.yaml'].signs;
  const rulers = signs.map((s) => s.lord);
  const dignity = kb.resources['vedic/dignity/sign-dignities.yaml'].grahas;
  const areas: Record<string, { houses: number[] }> =
    kb.resources['vedic/transits/qualifiers.yaml'].areas;
  function focusFor(
    input: DashaWindowInput,
    tier: string,
    periods: Active[],
    center: number,
    bounds: number[],
  ): Focus {
    const focus: Focus = {};
    function snapshot(at: number) {
      const lon: Record<string, number> = {};
      for (const g of planets)
        lon[g] = port.longitude(at, g, 'lahiri').longitude;
      lon.rahu = port.longitude(
        at,
        input.nodeType === 'true' ? 'trueNode' : 'meanNode',
        'lahiri',
      ).longitude;
      lon.ketu = (lon.rahu + 180) % 360;
      const positions = Object.fromEntries(
        Object.entries(lon).map(([g, d]) => [g, Math.floor(d / 30)]),
      );
      const owners = signs.map(({ id, lord }, s) => {
        const pair = method.dual.pairs[id];
        return pair
          ? dualLord(
              s,
              pair[0],
              pair[1],
              positions,
              rulers,
              (a, b) => a === b || method.targets[a].includes(b),
              (g) => dignity[g]?.exaltation === signs[positions[g]].id,
              (g) =>
                g === 'rahu' || g === 'ketu' ? 30 - (lon[g] % 30) : lon[g] % 30,
            )
          : lord;
      });
      return {
        positions,
        owners,
        lagna:
          tier === 'C'
            ? null
            : Math.floor(
                port.ascendant(at, input.latitude, input.longitude, 'lahiri') /
                  30,
              ),
      };
    }
    const times = new Set([center, ...bounds]);
    for (let t = bounds[0] + 5 / 1440; t < bounds[1]; t += 5 / 1440)
      times.add(t);
    const charts = [...times].map(snapshot),
      natal = charts[0];
    const lagna =
      natal.lagna !== null && charts.every((c) => c.lagna === natal.lagna);
    const frame = lagna ? 'lagna' : 'moon',
      origin = lagna ? natal.lagna! : natal.positions.moon;
    const house = (s: number) => mod(s - origin, 12) + 1;
    for (const lord of new Set(periods.map((p) => p.lord))) {
      const occupied = charts.every(
        (c) => c.positions[lord] === natal.positions[lord],
      )
        ? house(natal.positions[lord])
        : null;
      const owned =
        lord === 'rahu' || lord === 'ketu'
          ? []
          : signs.flatMap((_, s) =>
              charts.every((c) => c.owners[s] === lord) ? [house(s)] : [],
            );
      const keys = new Set<string>();
      for (const h of occupied === null ? owned : [...owned, occupied]) {
        const matches = Object.entries(areas).filter(([, a]) =>
          a.houses.includes(h),
        );
        matches.sort(
          ([, a], [, b]) => a.houses.indexOf(h) - b.houses.indexOf(h),
        );
        for (const [key] of matches) keys.add(key);
      }
      if (lagna || charts.every((c) => c.positions.moon === origin))
        focus[lord] = { frame, owned, occupied, areas: [...keys] };
    }

    return focus;
  }
  function computeFacts(
    input: DashaWindowInput,
    onStablePeriod?: (period: StablePeriod) => void,
    clipDisplayToWindow = true,
  ) {
    const {
      windowStartUtc,
      windowEndUtc,
      viewerTimeZone,
      latitude,
      longitude,
      timePrecision,
    } = input;
    const start = utcNanoseconds(windowStartUtc),
      end = utcNanoseconds(windowEndUtc);
    if (!(end > start && end - start <= 400n * 86400000000000n))
      throw new RangeError('Expected a positive window of at most 400 days');
    if (!(Math.abs(latitude) < 90 && Math.abs(longitude) <= 180))
      throw new RangeError('Invalid birthplace');
    birthEpoch(windowStartUtc, viewerTimeZone, 'known');
    const tier =
      timePrecision === 'known' || timePrecision === 'exact'
        ? 'A'
        : timePrecision === 'unknown' || timePrecision === '±1 h'
          ? 'C'
          : 'B';
    const base = computeVimshottari(port, kb, {
      birthInstantUtc: input.birthInstantUtc,
      timeZone: input.timeZone,
      timePrecision,
    });
    const convention = {
      ...base.convention,
      defaults: {
        nodes: 'occupied-house-only',
        yearClock: kb.periods.default_year,
        cycle: 'first-120-years-only',
        areas: 'unranked',
        tone: 'none',
      },
    };
    const window = { windowStartUtc, windowEndUtc, viewerTimeZone };
    const periods: Active[] = [],
      boundaries: Boundary[] = [];
    const result = { convention, window, tier, periods, boundaries };
    if (!base.timeline)
      return {
        ...result,
        focus: {} as Focus,
        timeline: null,
        withheld: 'moon-star-unstable' as const,
      };
    const { epoch, bounds } = birthWindow(input);
    const rows = byLevel(base.timeline, tier === 'A');
    const endpointRows =
      tier === 'A'
        ? []
        : bounds.map((at) => {
            const moon = port.longitude(at, 'moon', 'lahiri');
            const progress =
              (moon.longitude * 3600) / kb.periods.star_width_arcseconds;
            return byLevel(
              periodsFromSeed(
                kb,
                at,
                Math.floor(progress),
                progress % 1,
                base.convention.yearDays,
                1,
              ).timeline,
              false,
            );
          });
    const month = (instantUtc: string) =>
      calendarDate({ instantUtc, timeZone: viewerTimeZone }).slice(0, 7);
    const changes: { at: bigint; boundary: Boundary }[] = [];
    for (const level of levels) {
      for (const [i, { p, maha }] of rows[level].entries()) {
        const a = utcNanoseconds(p.startUtc),
          b = utcNanoseconds(p.endUtc);
        if (a >= end || b <= start) continue;
        // Transit intersections use only the span shared by all birth-time candidates.
        // Month-resolution display stamps cannot be used as UTC boundaries.
        if (onStablePeriod) {
          const candidates = [p, ...endpointRows.map((r) => r[level][i].p)];
          const left = candidates.reduce(
            (v, q) =>
              utcNanoseconds(q.startUtc) > utcNanoseconds(v) ? q.startUtc : v,
            windowStartUtc,
          );
          const right = candidates.reduce(
            (v, q) =>
              utcNanoseconds(q.endUtc) < utcNanoseconds(v) ? q.endUtc : v,
            windowEndUtc,
          );
          if (utcNanoseconds(left) < utcNanoseconds(right))
            onStablePeriod({
              level,
              lord: p.lord,
              startUtc: left,
              endUtc: right,
            });
        }
        function stamp(edge: 'startUtc' | 'endUtc', clip: boolean): Stamp {
          const isStart = edge === 'startUtc';
          const limit = isStart ? windowStartUtc : windowEndUtc;
          const clipped = clip && (isStart ? a < start : b > end);
          if (tier === 'A') return clipped ? limit : p[edge];
          const candidates = endpointRows.map((r) => {
            const utc = r[level][i].p[edge];
            if (
              clip &&
              (isStart
                ? utcNanoseconds(utc) < start
                : utcNanoseconds(utc) > end)
            )
              return month(limit);
            return month(utc);
          });
          return candidates[0] === candidates[1]
            ? { month: candidates[0] }
            : null;
        }
        periods.push({
          level,
          lord: p.lord,
          maha,
          startUtc: stamp('startUtc', clipDisplayToWindow),
          endUtc: stamp('endUtc', clipDisplayToWindow),
          clipped: a < start || b > end,
        });
        if (
          i > 0 &&
          a >= start &&
          endpointRows.every((r) => {
            const t = utcNanoseconds(r[level][i].p.startUtc);
            return start <= t && t < end;
          })
        ) {
          const atUtc = stamp('startUtc', false);
          if (atUtc)
            changes.push({
              at: a,
              boundary: {
                level,
                atUtc,
                fromLord: rows[level][i - 1].p.lord,
                toLord: p.lord,
              },
            });
        }
      }
    }
    changes.sort((a, b) =>
      a.at < b.at
        ? -1
        : a.at > b.at
          ? 1
          : levels.indexOf(a.boundary.level) - levels.indexOf(b.boundary.level),
    );
    boundaries.push(...changes.map((v) => v.boundary));
    const focus = periods.length
      ? focusFor(input, tier, periods, epoch.jdUt, bounds)
      : {};
    return { ...result, focus };
  }
  return {
    id: 'vedic-dasha-window',
    namespace: 'vedic',
    featureFlag: 'engine.vedic',
    computeFacts,
  };
}
export type DashaWindowResult = ReturnType<
  ReturnType<typeof createVedicDashaWindowEngine>['computeFacts']
>;
