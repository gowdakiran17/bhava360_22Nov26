import {
  birthEpoch,
  localScheduleTime,
  utcAtJulianDay,
  type WesternEphemerisPort,
} from '@bhava360/core';
import type { HoroscopeInput } from './horoscope';
import type { natalChart } from './index';
import { method, signs, wrap, transitReading, type Point } from './method';
import { tropicalMotion } from './direction-window';
import { motionGrid, signed, solvePasses } from './transit-solver';
import type { TimedContact } from './timed-contacts';
import { createWesternProgressionEngine, secondaryEpoch } from './progressions';
import { createWesternReturnEngine } from './returns';

type Target = [Point, number, number?];
type Window = { startUtc: string; endUtc: string };
type Natal = ReturnType<typeof natalChart>;
const jd = (utc: string) => birthEpoch(utc, 'UTC', 'known').jdUt;
const dateIn = (utc: string, zone: string) =>
  localScheduleTime(utc, zone).slice(0, 10);
const lunationOrb = 3;
const nodeOrb = 15;
export const monthDefaults = {
  lunationOrbDegrees: lunationOrb,
  eclipseNodeOrbDegrees: nodeOrb,
  seriesMovers: 'jupiter-through-pluto',
  progressedMoon: 'secondary-part-17',
} as const;

// Preserve gaps between passes even when several belong to the same series.
function groupSeries(contacts: TimedContact[], window: Window, zone: string) {
  const groups = new Map<string, TimedContact[]>();
  for (const c of contacts) {
    const key = [c.mover, c.target, c.aspect].join('/');
    const group = groups.get(key) ?? [];
    group.push(c);
    groups.set(key, group);
  }
  const end = jd(window.endUtc);
  return [...groups.values()].flatMap((group) => {
    const { mover, target, aspect, approximate, orb } = group[0];
    const passes = group
      .flatMap((c) => c.passes)
      .filter((p) => !p.enter || jd(p.enter) < end)
      .map((p) => {
        const startUtc = p.enter ?? window.startUtc,
          endUtc = p.leave ?? window.endUtc;
        const peakUtc = p.exact.filter((utc) => jd(utc) < end);
        return {
          startUtc,
          endUtc,
          peakUtc,
          clippedStart: p.enter === null,
          clippedEnd: p.leave === null,
          startLocalDate: dateIn(startUtc, zone),
          endLocalDate: dateIn(endUtc, zone),
          peakLocalDates: peakUtc.map((t) => dateIn(t, zone)),
        };
      })
      .sort((a, b) => jd(a.startUtc) - jd(b.startUtc));
    if (!passes.length) return [];
    const first = passes[0],
      last = passes[passes.length - 1],
      peakUtc = passes.flatMap((p) => p.peakUtc);
    return [
      {
        mover,
        target,
        aspect,
        orbDegrees: orb ?? method().transitOrb.degrees,
        ...(approximate ? { approximate } : {}),
        startUtc: first.startUtc,
        endUtc: last.endUtc,
        clippedStart: first.clippedStart,
        clippedEnd: last.clippedEnd,
        startLocalDate: first.startLocalDate,
        endLocalDate: last.endLocalDate,
        peakUtc,
        exactUtc: peakUtc,
        peakLocalDates: passes.flatMap((p) => p.peakLocalDates),
        passes,
        ruleIds: [transitReading(mover, target, aspect).readingId],
      },
    ];
  });
}

function lunations(
  port: WesternEphemerisPort,
  natal: Natal,
  targets: Target[],
  start: number,
  end: number,
  zone: string,
) {
  const flag = natal.convention.ephemerisFlag;
  const sun = tropicalMotion(port, 'sun', flag),
    moon = tropicalMotion(port, 'moon', flag);
  const phase = (t: number) => ({
    longitude: wrap(moon(t).longitude - sun(t).longitude),
    speed: moon(t).speed - sun(t).speed,
  });
  const grid = motionGrid(phase, start, end, 0.5);
  return (
    [
      ['new', 0],
      ['full', 180],
    ] as const
  )
    .flatMap(([kind, angle]) =>
      solvePasses((t) => signed(phase(t).longitude - angle), grid, 0).flatMap(
        (p) =>
          p.exact
            .filter((t) => t < end)
            .flatMap((t) => {
              const longitude = moon(t).longitude,
                exactUtc = utcAtJulianDay(t);
              const node = port.longitude(t, 'meanNode', 'tropical');
              if (node.flag !== flag || !Number.isFinite(node.longitude))
                throw new RangeError('Invalid tropical mean node');
              const distance = Math.abs(signed(longitude - node.longitude));
              const eclipsePossible =
                Math.min(distance, 180 - distance) <= nodeOrb;
              return targets.flatMap(([target, lon, arc]) => {
                const orbDegrees = Math.abs(signed(longitude - lon));
                const uncertainty =
                  natal.convention.timePrecision === '±1 h' ? (arc ?? 0) : 0;
                return orbDegrees + uncertainty <= lunationOrb
                  ? [
                      {
                        kind,
                        longitude,
                        target,
                        orbDegrees,
                        exactUtc,
                        localDate: dateIn(exactUtc, zone),
                        eclipsePossible,
                        ruleIds: ['western.transits.natal-contact-conjunction'],
                      },
                    ]
                  : [];
              });
            }),
      ),
    )
    .sort((a, b) => a.exactUtc.localeCompare(b.exactUtc));
}

function progressedMoon(
  port: WesternEphemerisPort,
  natal: Natal,
  input: HoroscopeInput,
  birth: number,
  start: number,
  end: number,
  zone: string,
) {
  const kb = method(),
    year = kb.secondaryDaysPerYear;
  const moon = tropicalMotion(port, 'moon', natal.convention.ephemerisFlag);
  const at = (life: number) => {
    const p = moon(secondaryEpoch(life, birth, year));
    return { longitude: p.longitude, speed: p.speed / year };
  };
  const grid = motionGrid(at, start, end, 5);
  const stamp = (t: number) => {
    const exactUtc = utcAtJulianDay(t);
    return { exactUtc, localDate: dateIn(exactUtc, zone) };
  };
  const engine = createWesternProgressionEngine(port);
  const windowStartUtc = utcAtJulianDay(start),
    windowEndUtc = utcAtJulianDay(end);
  const progressionAt = (instantUtc: string) =>
    engine.computeFacts({
      ...input,
      includeQuincunx: false,
      instantUtc,
      windowStartUtc,
      windowEndUtc,
    }).admin;
  const opening = progressionAt(windowStartUtc),
    closing = progressionAt(windowEndUtc);
  const snapshot = (
    t: number,
    { sign, house }: typeof opening.positions.moon,
  ) => ({ ...stamp(t), sign, house });
  const boundaries = [
    ...signs.map((sign, i) => ({
      longitude: i * 30,
      kind: 'sign' as const,
      value: sign,
    })),
    ...(natal.cusps ?? []).map((longitude, i) => ({
      longitude,
      kind: 'house' as const,
      value: i + 1,
    })),
  ];
  // The secondary Moon advances along the zodiac. Each solved boundary opens the next sign or house.
  const changes = boundaries
    .flatMap(({ longitude, kind, value }) =>
      solvePasses((t) => signed(at(t).longitude - longitude), grid, 0).flatMap(
        (p) =>
          p.exact
            .filter((t) => t < end)
            .map((t) => ({ ...stamp(t), kind, value })),
      ),
    )
    .sort((a, b) => a.exactUtc.localeCompare(b.exactUtc));
  const aspects = opening.contacts
    .filter((c) => c.mover === 'moon')
    .flatMap((c) =>
      c.passes
        .filter((p) => !p.enter || jd(p.enter) < end)
        .map((p) => {
          const startUtc = p.enter ?? utcAtJulianDay(start),
            endUtc = p.leave ?? utcAtJulianDay(end);
          const exactUtc = p.exact.filter((t) => jd(t) < end);
          return {
            target: c.target,
            aspect: c.aspect,
            orbDegrees: kb.progressionOrb.degrees,
            startUtc,
            endUtc,
            startLocalDate: dateIn(startUtc, zone),
            endLocalDate: dateIn(endUtc, zone),
            exactUtc,
            localDates: exactUtc.map((t) => dateIn(t, zone)),
            ruleIds: ['western.progressions.secondary-contact-' + c.aspect],
          };
        }),
    );
  const exactUtc = [
    ...new Set([
      ...changes.map((c) => c.exactUtc),
      ...aspects.flatMap((c) => c.exactUtc),
    ]),
  ].sort();
  return {
    exactUtc,
    localDates: exactUtc.map((t) => dateIn(t, zone)),
    start: snapshot(start, opening.positions.moon),
    end: snapshot(end, closing.positions.moon),
    changes,
    aspects,
    ruleIds: ['western.progressions.progressed-moon'],
  };
}

export function monthFacts(
  port: WesternEphemerisPort,
  input: HoroscopeInput,
  natal: Natal,
  targets: Target[],
  window: Window,
  contacts: TimedContact[],
) {
  const start = jd(window.startUtc),
    end = jd(window.endUtc),
    birth = jd(input.birthInstantUtc),
    zone = input.viewerTimeZone;
  const precise =
    input.timePrecision === 'known' || input.timePrecision === 'exact';
  const solar =
    precise && end > birth
      ? createWesternReturnEngine(port).computeFacts({
          ...input,
          windowStartUtc: utcAtJulianDay(Math.max(start, birth)),
          windowEndUtc: window.endUtc,
        }).admin.returnChart
      : null;
  return {
    series: groupSeries(contacts, window, zone),
    lunations: lunations(port, natal, targets, start, end, zone),
    ...(precise && start >= birth
      ? {
          progressedMoon: progressedMoon(
            port,
            natal,
            input,
            birth,
            start,
            end,
            zone,
          ),
        }
      : {}),
    ...(solar && jd(solar.instantUtc) < end
      ? {
          returnTheme: {
            exactUtc: solar.instantUtc,
            localDate: dateIn(solar.instantUtc, zone),
            sunHouse: solar.comparison?.sunHouse.returned ?? null,
            ruleIds: ['western.returns.solar-return'],
          },
        }
      : {}),
  };
}
