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

function panchangContext(
  port: EphemerisPort,
  kb: Catalogue,
  input: PanchangInput,
) {
  const {
    instantUtc,
    timeZone,
    latitude,
    longitude,
    elevationM = kb.observer.elevation_default_m,
    sunriseMethod = 'apparent-upper-limb',
    nodeType = 'mean',
  } = input;
  if (
    !Number.isFinite(latitude) ||
    Math.abs(latitude) > 90 ||
    !Number.isFinite(longitude) ||
    Math.abs(longitude) > 180 ||
    !Number.isFinite(elevationM)
  )
    throw new RangeError('Invalid observer');
  const at = birthEpoch(instantUtc, timeZone, 'known').jdUt;
  const flag = port.longitude(at, 'sun', 'lahiri').flag;
  function position(t: number, body: 'moon' | 'sun') {
    const p = port.longitude(t, body, 'lahiri');
    if (p.flag !== flag) throw new Error('Mixed ephemerides in Panchang');
    return p.longitude;
  }
  const moon = (t: number) => position(t, 'moon');
  const elongation = (t: number) => normalize(moon(t) - position(t, 'sun'));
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
      sunriseMethod,
      latitude,
      longitude,
      timeZone,
      elevationM,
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
    onDays: (day: SolarDay, previous: SolarDay, next: SolarDay) => festivals(
      day, previous, next, sun, calendar,
      { ekadashi: labels('ekadashi'), purnima: labels('purnima'), amavasya: labels('amavasya') },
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
  ));
}

export function computePanchangTithi(port: EphemerisPort, kb: Catalogue, input: PanchangInput) {
  const { at, elongation } = panchangContext(port, kb, input);
  const tithi = limbInterval(at, elongation, kb.widths.tithi);
  return { number: tithi.index + 1, endUtc: utcAtJulianDay(tithi.end) };
}

export function computePanchang(port: EphemerisPort, kb: Catalogue, input: PanchangInput) {
  const { instantUtc, timeZone } = input;
  const context = panchangContext(port, kb, input);
  const { at, moon, sun, elongation, today, onDay, convention } = context;
  const { calendar, onDays } = festivalCalendar(kb, context);
  const t = limbInterval(at, elongation, kb.widths.tithi);
  const k = limbInterval(at, elongation, kb.widths.karana);
  const n = limbInterval(at, moon, kb.widths.nakshatra);
  const y = limbInterval(
    at,
    (t) => normalize(moon(t) + sun(t)),
    kb.widths.yoga,
  );
  function solarDay(offset: number): SolarDay {
    const bounds =
      offset === 0 ? today : localDayBounds(instantUtc, timeZone, offset);
    return {
      weekday: bounds.weekday,
      date: bounds.date,
      sunrise: onDay(bounds, 'rise'),
      sunset: onDay(bounds, 'set'),
    };
  }
  const day = solarDay(0),
    previous = solarDay(-1),
    next = solarDay(1);
  const { sunrise: rise, sunset: set } = day;
  const vara = sunriseWeekday(at, day, previous);
  const resource = (file: string) =>
    kb.resources['vedic/panchang/' + file + '.yaml'];
  function moonEvent(event: 'rise' | 'set') {
    const value = onDay(today, event, 'moon');
    return value === null ? null : utcAtJulianDay(value);
  }
  return {
    moonriseUtc: moonEvent('rise'),
    moonsetUtc: moonEvent('set'),
    masa: calendar.month(at),
    sunriseTithis: sunriseTithis(rise, next.sunrise, elongation),
    windows: dayWindows(
      day,
      previous.sunset,
      next.sunrise,
      resource('day-night'),
      resource('limbs').day_eighths_sunday_first,
      resource('limb-tables').vara,
    ),
    festivals: onDays(day, previous, next),
    sunriseUtc: rise === null ? null : utcAtJulianDay(rise),
    sunsetUtc: set === null ? null : utcAtJulianDay(set),
    vara,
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
    karana: {
      index: k.index,
      ...interval(k.start, k.end),
      name:
        kb.tables.karana.fixed[k.index] ??
        kb.tables.karana.movable[(k.index - 1) % 7],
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
