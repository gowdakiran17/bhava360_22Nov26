import {
  birthEpoch,
  localDayBounds,
  utcAtJulianDay,
  type EphemerisPort,
} from '@bhava360/core';
import type { Catalogue } from './catalogue';
import { firstCrossing, lunarCalendar } from './lunar-calendar';
import { computePanchang, limbInterval } from './panchang';
import { bodies, mod, resource } from './strength-chart';
import { motion, transitWindows, type Graha } from './transit-windows';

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

// Each step spans less than half a revolution. Split at extrema before looking
// for threshold crossings, so a short retrograde excursion has two boundaries.
function angleCuts(
  start: number,
  end: number,
  step: number,
  angle: (t: number) => number,
  edges: number[],
  add: (t: number) => void,
  speed?: (t: number) => number,
) {
  for (let a = start; a < end; ) {
    const b = Math.min(end, a + step),
      points = [b];
    if (speed && speed(a) < 0 !== speed(b) < 0) {
      const negative = speed(b) < 0;
      const station = firstCrossing(a, b, (t) => speed(t) < 0 === negative);
      points.unshift(station);
      add(station);
    }
    let lo = a;
    for (const hi of points) {
      const origin = angle(lo);
      const unwrap = (t: number) => origin + mod(angle(t) - origin + 180) - 180;
      const finish = unwrap(hi),
        forward = finish > origin;
      for (const e of edges) {
        const target = forward
          ? origin + mod(e - origin)
          : origin - mod(origin - e);
        if (target === origin || (forward ? target > finish : target < finish))
          continue;
        add(
          firstCrossing(lo, hi, (t) =>
            forward ? unwrap(t) >= target : unwrap(t) < target,
          ),
        );
      }
      lo = hi;
    }
    a = b;
  }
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
  const weekdays =
    'sunday monday tuesday wednesday thursday friday saturday'.split(' ');
  const firstInstant = utcAtJulianDay(start);
  for (let offset = 0; ; offset++) {
    const day = localDayBounds(firstInstant, place.timeZone, offset);
    if (day.start >= end) break;
    const instantUtc = utcAtJulianDay((day.start + day.end) / 2);
    const p = computePanchang(port, kb, { ...place, instantUtc });
    const rise = p.sunriseUtc && julian(p.sunriseUtc),
      set = p.sunsetUtc && julian(p.sunsetUtc);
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
    if (p.windows) {
      const rahu = p.windows.rahuKaal;
      span('rahu-kalam', julian(rahu.startUtc), julian(rahu.endUtc));
      if (overlay)
        span(
          'abhijit-day',
          julian(p.windows.abhijit.startUtc),
          julian(p.windows.abhijit.endUtc),
        );
    }
    days.push({
      ...day,
      weekdayName: weekday,
      rise,
      set,
      complete: p.windows !== null,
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
