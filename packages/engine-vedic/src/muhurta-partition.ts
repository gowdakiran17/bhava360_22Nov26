import {
  birthEpoch,
  localDayBounds,
  utcAtJulianDay,
  type EphemerisPort,
} from '@bhava360/core';
import type { Catalogue } from './catalogue';
import { lunarCalendar } from './lunar-calendar';
import { panchangSolarWindows, limbInterval } from './panchang';
import { bodies, mod, resource } from './strength-chart';
import {
  angleCuts,
  motion,
  transitWindows,
  type Graha,
} from './transit-windows';

export const julian = (utc: string) => birthEpoch(utc, 'UTC', 'known').jdUt;
export interface ElectionPlace {
  city: string;
  latitude: number;
  longitude: number;
  timeZone: string;
  elevationM?: number;
}
export interface Span {
  start: number;
  end: number;
}
export const contains = (s: Span, t: number) => s.start <= t && t < s.end;
export function combustion(
  separation: number,
  speed: number,
  direct: number,
  retrograde: number,
) {
  if (speed === 0 && separation <= direct !== separation <= retrograde)
    return null;
  return separation <= (speed < 0 ? retrograde : direct);
}

export function partition(
  port: EphemerisPort,
  kb: Catalogue,
  place: ElectionPlace,
  start: number,
  end: number,
  combustBodies: readonly ('jupiter' | 'venus')[],
  overlay: boolean,
  extraCuts: number[],
) {
  const cuts = new Set([start, end]);
  function add(t: number) {
    if (t > start && t < end) cuts.add(t);
  }
  extraCuts.forEach(add);
  const lon = (t: number, g: Graha) => motion(port, t, g).longitude;
  const asc = (t: number) =>
    port.ascendant(t, place.latitude, place.longitude, 'lahiri');
  const phase = (t: number) => mod(lon(t, 'moon') - lon(t, 'sun'));
  const cal = lunarCalendar(
    phase,
    (t) => lon(t, 'sun'),
    resource(kb, 'panchang/calendar-profiles').amanta_months_by_entered_sign,
    'amanta',
  );
  const days = [];
  const spans: { kind: string; start: number; end: number }[] = [];
  function span(kind: string, a: number, b: number) {
    spans.push({ kind, start: a, end: b });
    add(a);
    add(b);
  }
  const intervals = resource(kb, 'panchang/election-intervals');
  const abhijitExcluded = kb.rules['vedic.muhurta.abhijit']?.rule.weekday_exclude ?? 'wednesday';
  const weekdays =
    'sunday monday tuesday wednesday thursday friday saturday'.split(' ');
  const firstInstant = utcAtJulianDay(start);
  for (let offset = 0; ; offset++) {
    const day = localDayBounds(firstInstant, place.timeZone, offset);
    if (day.start >= end) break;
    const instantUtc = utcAtJulianDay((day.start + day.end) / 2);
    const { day: solar, windows } = panchangSolarWindows(port, kb, { ...place, instantUtc });
    // Keep the same UTC round-trip and half-open window boundaries as Panchang.
    const rise = solar.sunrise === null ? null : julian(utcAtJulianDay(solar.sunrise));
    const set = solar.sunset === null ? null : julian(utcAtJulianDay(solar.sunset));
    const weekday = weekdays[day.weekday];
    if (typeof rise === 'number') add(rise);
    if (typeof set === 'number') add(set);
    if (typeof rise === 'number' && typeof set === 'number' && set > rise) {
      for (const j of intervals.durmuhurta[weekday].day as number[])
        span(
          'durmuhurta',
          rise + ((set - rise) * (j - 1)) / 15,
          rise + ((set - rise) * j) / 15,
        );
    }
    if (windows) {
      const rahu = windows.rahuKaal;
      span('rahu-kalam', julian(rahu.startUtc), julian(rahu.endUtc));
      if (overlay && weekday !== abhijitExcluded)
        span(
          'abhijit-day',
          julian(windows.abhijit.startUtc),
          julian(windows.abhijit.endUtc),
        );
    }
    days.push({
      ...day,
      weekdayName: weekday,
      rise,
      set,
      complete: windows !== null,
      sunriseMonth: typeof rise === 'number' ? cal.lunation(rise).name : null,
      sunriseTithi:
        typeof rise === 'number' ? Math.floor(phase(rise) / 12) + 1 : null,
    });
    add(day.end);
  }
  // The same limb bracketer supplies the daily Panchang and each actual star length.
  const limb = (
    angle: (t: number) => number,
    width: number,
    visit?: (s: ReturnType<typeof limbInterval>) => void,
  ) => {
    let cursor = start;
    while (cursor < end) {
      const item = limbInterval(cursor, angle, width);
      if (item.end <= cursor)
        throw new RangeError('Non-advancing Panchang interval');
      add(item.end);
      visit?.(item);
      cursor = item.end;
    }
  };
  limb(phase, kb.widths.karana); // every second karana boundary is a tithi boundary
  limb((t) => mod(lon(t, 'sun') + lon(t, 'moon')), kb.widths.yoga);
  limb(
    (t) => lon(t, 'moon'),
    kb.widths.nakshatra,
    (s) => {
      const star = kb.nakshatras[s.index].id.split('.').pop()!;
      const row = intervals.stars[star],
        unit = (s.end - s.start) / 60;
      for (const offset of row.varjyam as number[])
        span(
          'varjyam',
          s.start + offset * unit,
          s.start + (offset + intervals.duration_ghatis) * unit,
        );
      span(
        'amrit-kalam',
        s.start + row.amrit * unit,
        s.start + (row.amrit + intervals.duration_ghatis) * unit,
      );
    },
  );
  const quarters = Array.from({ length: 108 }, (_, i) => (i * 10) / 3);
  // D9, padas and the default gandanta edges are on the same angular grid.
  const gandanta = resource(kb, 'vargas/advanced').gandanta;
  const edges = [
    ...new Set([
      ...quarters,
      ...(gandanta.joints_deg as number[]).flatMap((j) => [
        mod(j - gandanta.halfwidth_deg),
        mod(j + gandanta.halfwidth_deg),
      ]),
    ]),
  ];
  angleCuts(start, end, 1 / 144, asc, edges, add);
  const aux = resource(kb, 'muhurta/activity-factors').abhijit_span;
  angleCuts(
    start,
    end,
    1,
    (t) => lon(t, 'moon'),
    overlay
      ? [
          ...edges,
          aux.start_arcseconds_inclusive / 3600,
          aux.end_arcseconds_exclusive / 3600,
        ]
      : edges,
    add,
  );
  const starEdges = Array.from({ length: 27 }, (_, i) => (i * 40) / 3);
  for (const g of bodies) {
    for (const w of transitWindows(port, g, start, end)) add(w.start);
    if (g !== 'moon')
      angleCuts(
        start,
        end,
        1,
        (t) => lon(t, g),
        starEdges,
        add,
        (t) => motion(port, t, g).speed,
      );
  }
  const orbs = resource(kb, 'states/combustion-orbs').orbs;
  for (const g of combustBodies) {
    const limits = [orbs.direct[g], orbs.retrograde[g]].flatMap((v) => [
      v,
      360 - v,
    ]);
    angleCuts(
      start,
      end,
      0.5,
      (t) => mod(lon(t, g) - lon(t, 'sun')),
      limits,
      add,
      (t) => motion(port, t, g).speed - motion(port, t, 'sun').speed,
    );
  }
  // Collapse numerical copies of the same astronomical boundary (<1 ms).
  const ordered = [...cuts].sort((a, b) => a - b);
  const interior = ordered.filter(
    (x, i) =>
      x > start && x < end && x - ordered[i - 1] > 1e-8 && end - x > 1e-8,
  );
  return { cuts: [start, ...interior, end], days, spans, cal, asc, phase };
}
