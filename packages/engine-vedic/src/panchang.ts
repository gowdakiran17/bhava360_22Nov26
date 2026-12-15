import { solarCycle } from './solar-cycle';
import {
  birthEpoch,
  localDayBounds,
  utcAtJulianDay,
  type EphemerisPort,
  type SunriseMethod,
} from '@bhava360/core';
import type { Catalogue } from './catalogue';

import {
  dayWindows,
  slot,
  interval,
  horizonEvent,
  type SolarDay,
} from './panchang-day';
import {
  lunarCalendar,
  festivals,
  sunriseTithis,
  firstCrossing,
  type CalendarProfile,
} from './lunar-calendar';

export interface PanchangInput {
  instantUtc: string;
  latitude: number;
  longitude: number;
  timeZone: string;
  calendarProfile?: CalendarProfile;
  elevationM?: number;
  nodeType?: 'mean' | 'true';
  sunriseMethod?: SunriseMethod;
}

function normalize(x: number) {
  const remainder = x % 360;
  return remainder < 0 ? (remainder + 360) % 360 : remainder;
}

// Over the bracketing window each lunar angle moves forward by less than half a turn.
export function limbInterval(
  at: number,
  angle: (t: number) => number,
  widthSeconds: number,
) {
  const origin = angle(at);
  const index = Math.floor((origin * 3600) / widthSeconds);
  function unwrapped(t: number) {
    const value = angle(t);
    if (value - origin > 180) return value - 360;
    if (origin - value > 180) return value + 360;
    return value;
  }
  function crossing(target: number, lo: number, hi: number) {
    if (unwrapped(lo) > target || unwrapped(hi) < target)
      throw new RangeError('Lunar crossing outside bracket');
    return firstCrossing(lo, hi, (time) => unwrapped(time) >= target);
  }
  return {
    index,
    start: crossing((index * widthSeconds) / 3600, at - 2, at),
    end: crossing(((index + 1) * widthSeconds) / 3600, at, at + 2),
  };
}

function panchangObserver(port: EphemerisPort, kb: Catalogue, input: PanchangInput) {
  const {
    latitude,
    longitude,
    elevationM = kb.observer.elevation_default_m,
    sunriseMethod = 'apparent-upper-limb',
  } = input;
  if (
    !Number.isFinite(latitude) ||
    Math.abs(latitude) > 90 ||
    !Number.isFinite(longitude) ||
    Math.abs(longitude) > 180 ||
    !Number.isFinite(elevationM)
  )
    throw new RangeError('Invalid observer');
  function onDay(
    day: ReturnType<typeof localDayBounds>,
    event: 'rise' | 'set',
    body: 'sun' | 'moon' = 'sun',
  ) {
    return horizonEvent(
      port,
      day,
      body,
      event,
      latitude,
      longitude,
      elevationM,
      body === 'moon' ? 'apparent-upper-limb' : sunriseMethod,
    );
  }
  return { onDay, latitude, longitude, elevationM, sunriseMethod };
}

function panchangContext(
  port: EphemerisPort,
  kb: Catalogue,
  input: PanchangInput,
) {
  const { instantUtc, timeZone, nodeType = 'mean' } = input;
  const { onDay, ...observer } = panchangObserver(port, kb, input);
  const at = birthEpoch(instantUtc, timeZone, 'known').jdUt;
  const flag = port.longitude(at, 'sun', 'lahiri').flag;
  function position(t: number, body: 'moon' | 'sun') {
    const p = port.longitude(t, body, 'lahiri');
    if (p.flag !== flag) throw new Error('Mixed ephemerides in Panchang');
    return p.longitude;
  }
  const moon = (t: number) => position(t, 'moon');
  const elongation = (t: number) => normalize(moon(t) - position(t, 'sun'));
  const today = localDayBounds(instantUtc, timeZone);
  const calendarProfile = input.calendarProfile ?? 'amanta';
  if (calendarProfile !== 'amanta' && calendarProfile !== 'purnimanta')
    throw new RangeError('Unknown calendar profile');
  return {
    at, moon, sun: (t: number) => position(t, 'sun'), elongation, today, onDay,
    convention: {
      calendarProfile,
      ayanamsaId: 'lahiri',
      siderealMode: 1,
      ephemerisFlag: flag,
      nodeType,
      ...observer,
      timeZone,
      pressureHpa: kb.observer.pressure_hpa,
      temperatureC: kb.observer.temperature_c,
    },
  };
}

/** Daily tone needs only the anchor tithi, sunset and calculation conventions. */
export function panchangToneContext(port: EphemerisPort, kb: Catalogue, input: PanchangInput, includeSunset = true) {
  const { at, elongation, today, onDay, convention } = panchangContext(port, kb, input);
  const sunset = includeSunset ? onDay(today, 'set') : null;
  return {
    tithi: Math.floor((elongation(at) * 3600) / kb.widths.tithi) + 1,
    sunsetUtc: sunset === null ? null : utcAtJulianDay(sunset),
    convention,
  };
}

function festivalCalendar(kb: Catalogue, context: ReturnType<typeof panchangContext>) {
  const { sun, elongation, convention: { calendarProfile } } = context;
  const calendar = lunarCalendar(
    elongation,
    sun,
    kb.resources['vedic/panchang/calendar-profiles.yaml'].amanta_months_by_entered_sign,
    calendarProfile,
  );
  const labels = (id: string): number[] =>
    kb.rules['vedic.panchang.' + id].rule.conditions.all[0].value;
  return {
    calendar,
    onDays: (day: SolarDay, previous: SolarDay, next: SolarDay, moonrise: number | null) => festivals(
      day, previous, next, sun, calendar,
      { ekadashi: labels('ekadashi'), purnima: labels('purnima'), amavasya: labels('amavasya') },
      moonrise,
      instant => {
        const limb = limbInterval(instant, elongation, kb.widths.tithi);
        return { ...limb, number: limb.index + 1 };
      },
    ),
  };
}

/** Use the same observances as daily Panchang, sharing sunrise and lunation work. */
export function computeFestivalDays(
  port: EphemerisPort,
  kb: Catalogue,
  place: Omit<PanchangInput, 'instantUtc'>,
  instants: readonly string[],
) {
  if (!instants.length) return [];
  const context = panchangContext(port, kb, { ...place, instantUtc: instants[0] });
  const { onDays } = festivalCalendar(kb, context);
  const solarDays = new Map<number, SolarDay>();
  function solarDay(instant: string, offset: number) {
    const bounds = localDayBounds(instant, place.timeZone, offset);
    const hit = solarDays.get(bounds.start);
    if (hit) return hit;
    const day = {
      start: bounds.start,
      date: bounds.date,
      weekday: bounds.weekday,
      sunrise: context.onDay(bounds, 'rise'),
      sunset: context.onDay(bounds, 'set'),
    };
    solarDays.set(bounds.start, day);
    return day;
  }
  return instants.flatMap(instant => onDays(
    solarDay(instant, 0), solarDay(instant, -1), solarDay(instant, 1),
    context.onDay(localDayBounds(instant, place.timeZone), 'rise', 'moon'),
  ));
}

export function computePanchangTithi(port: EphemerisPort, kb: Catalogue, input: PanchangInput) {
  const { at, elongation } = panchangContext(port, kb, input);
  const tithi = limbInterval(at, elongation, kb.widths.tithi);
  return { number: tithi.index + 1, endUtc: utcAtJulianDay(tithi.end) };
}

function readSolarWindows(port: EphemerisPort, kb: Catalogue, input: PanchangInput) {
  const { instantUtc, timeZone } = input;
  const { onDay } = panchangObserver(port, kb, input);
  function solarDay(offset: number): SolarDay {
    const bounds = localDayBounds(instantUtc, timeZone, offset);
    return {
      weekday: bounds.weekday,
      start: bounds.start,
      date: bounds.date,
      sunrise: onDay(bounds, 'rise'),
      sunset: onDay(bounds, 'set'),
    };
  }
  const day = solarDay(0);
  const previous = solarDay(-1);
  const next = solarDay(1);
  const windows = dayWindows(
    day,
    previous.sunset,
    next.sunrise,
    kb.resources['vedic/panchang/day-night.yaml'],
    kb.resources['vedic/panchang/limbs.yaml'].day_eighths_sunday_first,
    kb.resources['vedic/panchang/limb-tables.yaml'].vara,
  );
  return { day, previous, next, windows };
}

const solarWindows = new WeakMap<EphemerisPort, WeakMap<Catalogue, Map<string, ReturnType<typeof readSolarWindows>>>>();

// The astronomical limbs depend on the observation instant. The solar schedule
// is shared by all observations on the same civil day, including election windows.
export function panchangSolarWindows(port: EphemerisPort, kb: Catalogue, input: PanchangInput) {
  const { instantUtc, timeZone, latitude, longitude,
    elevationM = kb.observer.elevation_default_m, sunriseMethod = 'apparent-upper-limb' } = input;
  const { date } = localDayBounds(instantUtc, timeZone);
  let catalogues = solarWindows.get(port);
  if (!catalogues) {
    catalogues = new WeakMap();
    solarWindows.set(port, catalogues);
  }
  let days = catalogues.get(kb);
  if (!days) {
    days = new Map();
    catalogues.set(kb, days);
  }
  const key = JSON.stringify([date, timeZone, latitude, longitude, elevationM, sunriseMethod]);
  // Keep validation ahead of returning a cache hit, including non-finite observer inputs.
  panchangObserver(port, kb, input);
  const hit = days.get(key);
  if (hit) return hit;
  const result = readSolarWindows(port, kb, input);
  days.set(key, result);
  if (days.size > 512) days.delete(days.keys().next().value!);
  return result;
}

export function computePanchang(port: EphemerisPort, kb: Catalogue, input: PanchangInput) {
  const context = panchangContext(port, kb, input);
  const { at, moon, sun, elongation, today, onDay, convention } = context;
  const { calendar, onDays } = festivalCalendar(kb, context);
  const t = limbInterval(at, elongation, kb.widths.tithi);
  const k = limbInterval(at, elongation, kb.widths.karana);
  const n = limbInterval(at, moon, kb.widths.nakshatra);
  const yogaAt = (instant: number) => limbInterval(
    instant,
    (t) => normalize(moon(t) + sun(t)),
    kb.widths.yoga,
  );
  const { day, previous, next, windows } = panchangSolarWindows(port, kb, input);
  const y = yogaAt(at);
  const sunriseYoga = yogaAt(day.sunrise ?? at);
  const followingYoga = day.sunrise !== null && next.sunrise !== null && sunriseYoga.end < next.sunrise
    ? yogaAt(sunriseYoga.end) : null;
  const yogaLimb = (limb: typeof y) => ({
    number: limb.index + 1, name: kb.tables.yoga[limb.index], ...interval(limb.start, limb.end),
  });
  const { sunrise: rise, sunset: set } = day;
  const vara = sunriseWeekday(at, day, previous);
  const weekday = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][day.weekday];
  const timing = kb.resources['vedic/panchang/election-intervals.yaml'];
  const durmuhurta = timing.durmuhurta[weekday];
  const quietTimes = [
    ...(rise !== null && set !== null && rise < set
      ? (durmuhurta.day as number[]).map(i => slot(rise, set, i, 15)) : []),
    ...(set !== null && next.sunrise !== null && set < next.sunrise
      ? (durmuhurta.night as number[]).map(i => slot(set, next.sunrise!, i, 15)) : []),
  ];
  const nextStar = limbInterval(n.end + 1 / 86400, moon, kb.widths.nakshatra);
  const nextTithi = limbInterval(t.end + 1 / 86400, elongation, kb.widths.tithi);
  const otherKarana = limbInterval(k.index % 2 === 0 ? k.end + 1 / 86400 : k.start - 1 / 86400, elongation, kb.widths.karana);
  const nameKarana = (index: number) => kb.tables.karana.fixed[index] ?? kb.tables.karana.movable[(index - 1) % 7];
  const karanas = [k, otherKarana].sort((a, b) => a.start - b.start).map(value => ({
    name: nameKarana(value.index), ...interval(value.start, value.end),
  }));
  const activeStar = kb.nakshatras[n.index].id.split('.').pop()!;
  const ghati = (n.end - n.start) / 60;
  const amritStart = n.start + ghati * timing.stars[activeStar].amrit;
  const varaStart = vara === day.weekday ? rise : previous.sunrise;
  const varaEnd = vara === day.weekday ? next.sunrise : rise;
  function moonEvent(event: 'rise' | 'set') {
    const value = onDay(today, event, 'moon');
    return value === null ? null : utcAtJulianDay(value);
  }
  return {
    moonriseUtc: moonEvent('rise'),
    moonsetUtc: moonEvent('set'),
    solarCycle: rise === null ? null : solarCycle(today.date, sun(rise)),
    masa: calendar.month(at),
    sunriseTithis: sunriseTithis(rise, next.sunrise, elongation),
    windows,
    festivals: onDays(day, previous, next, onDay(today, 'rise', 'moon')),
    sunriseUtc: rise === null ? null : utcAtJulianDay(rise),
    sunsetUtc: set === null ? null : utcAtJulianDay(set),
    nextSunriseUtc: next.sunrise === null ? null : utcAtJulianDay(next.sunrise),
    civilWeekday: day.weekday,
    sunriseYoga: yogaLimb(sunriseYoga),
    nextYoga: followingYoga ? yogaLimb(followingYoga) : null,
    vara,
    varaInterval: vara !== null && varaStart !== null && varaEnd !== null && varaStart < varaEnd ? interval(varaStart, varaEnd) : null,
    durmuhurta: quietTimes,
    amritKalam: interval(amritStart, amritStart + ghati * timing.duration_ghatis),
    nextNakshatra: { ...kb.nakshatras[nextStar.index], ...interval(n.end, nextStar.end) },
    nextTithi: { ...kb.tables.tithi[nextTithi.index], ...interval(t.end, nextTithi.end) },
    tithi: {
      ...kb.tables.tithi[t.index],
      ...interval(t.start, t.end),
    },
    nakshatra: {
      ...kb.nakshatras[n.index],
      ...interval(n.start, n.end),
    },
    yoga: {
      number: y.index + 1,
      name: kb.tables.yoga[y.index],
      ...interval(y.start, y.end),
    },
    karanas,
    karana: {
      index: k.index,
      ...interval(k.start, k.end),
      name: nameKarana(k.index),
    },
    convention,
  };
}

export function sunriseWeekday(
  at: number,
  day: Pick<SolarDay, 'weekday' | 'sunrise'>,
  previous: Pick<SolarDay, 'weekday' | 'sunrise'>,
) {
  const rise = day.sunrise;
  return rise === null
    ? null
    : at >= rise
      ? day.weekday
      : previous.sunrise === null
        ? null
        : previous.weekday;
}

/** Traditional weekday and lunar-star overlaps on a sunrise-to-sunrise day. */
export function computeElectionYogas(port: EphemerisPort, kb: Catalogue, input: PanchangInput) {
  const { today, onDay, moon } = panchangContext(port, kb, input);
  const sunrise = onDay(today, 'rise');
  const next = onDay(localDayBounds(input.instantUtc, input.timeZone, 1), 'rise');
  if (sunrise === null || next === null) return [];
  const rules = kb.resources['vedic/panchang/election-yogas.yaml'];
  const weekday = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][today.weekday];
  const matches: ({ kind: 'sarvartha' | 'amrita'; date: string } & ReturnType<typeof interval>)[] = [];
  let at = sunrise;
  let sample = sunrise;
  while (at < next) {
    const star = limbInterval(sample, moon, kb.widths.nakshatra);
    const name = kb.nakshatras[star.index].id.split('.').pop()!;
    const end = Math.min(star.end, next);
    const times = interval(at, end);
    if (rules.sarvartha[weekday].includes(name)) matches.push({ kind: 'sarvartha', date: today.date, ...times });
    if (rules.amrita_siddhi[weekday] === name) matches.push({ kind: 'amrita', date: today.date, ...times });
    // A crossing is found to finite precision. Step past it before looking up the next star.
    at = end;
    sample = end + 1 / 86400;
  }
  return matches;
}
