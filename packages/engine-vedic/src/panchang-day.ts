import {
  utcAtJulianDay,
  type EphemerisPort,
  type SunriseMethod,
} from '@bhava360/core';

export interface SolarDay {
  start?: number;
  sunrise: number | null;
  sunset: number | null;
  weekday: number;
  date: string;
}
export const interval = (start: number, end: number) => ({
  startUtc: utcAtJulianDay(start),
  endUtc: utcAtJulianDay(end),
});
export interface WindowTables {
  abhijit: [number, number];
  brahma: [number, number];
  hora_cycle: string[];
  choghadiya_order: string[];
  night_cycle: string[];
  day_first_sun_through_sat: string[];
  night_first_sun_through_sat: string[];
  day_step: number;
  night_step: number;
}

export function slot(a: number, b: number, j: number, n: number) {
  return interval(a + ((j - 1) * (b - a)) / n, a + (j * (b - a)) / n);
}
function choghadiya(
  a: number,
  b: number,
  cycle: string[],
  label: string,
  step: number,
) {
  const index = cycle.indexOf(label);
  return Array.from({ length: 8 }, (_, i) => ({
    ...slot(a, b, i + 1, 8),
    label: cycle[(index + i * step) % cycle.length],
  }));
}
function weekdayHour(day: number, table: WindowTables, varaLords: Record<string, string>) {
  const weekday = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][day];
  return table.hora_cycle.indexOf(varaLords[weekday]);
}

/** Daytime slots depend only on the current rise and set, even at polar-season edges. */
export function daylightWindows(
  rise: number,
  set: number,
  w: number,
  table: WindowTables,
  eighths: Record<'rahu' | 'yamaganda' | 'gulika', number[]>,
  varaLords: Record<string, string>,
) {
  const hora = table.hora_cycle;
  const first = weekdayHour(w, table, varaLords);
  return {
    rahuKaal: slot(rise, set, eighths.rahu[w], 8),
    yamaganda: slot(rise, set, eighths.yamaganda[w], 8),
    gulika: slot(rise, set, eighths.gulika[w], 8),
    abhijit: slot(rise, set, ...table.abhijit),
    hora: Array.from({ length: 12 }, (_, i) => ({
      ...slot(rise, set, i + 1, 12),
      lord: hora[(first + i) % hora.length],
    })),
    choghadiya: choghadiya(
      rise,
      set,
      table.choghadiya_order,
      table.day_first_sun_through_sat[w],
      table.day_step,
    ),
  };
}
export function dayWindows(
  day: SolarDay,
  previousSet: number | null,
  nextRise: number | null,
  table: WindowTables,
  eighths: Record<'rahu' | 'yamaganda' | 'gulika', number[]>,
  varaLords: Record<string, string>,
) {
  const { sunrise: rise, sunset: set, weekday: w } = day;
  if (
    previousSet === null ||
    rise === null ||
    set === null ||
    nextRise === null ||
    !(previousSet < rise && rise < set && set < nextRise)
  )
    return null;

  const daylight = daylightWindows(rise, set, w, table, eighths, varaLords);
  const hora = table.hora_cycle;
  const first = hora.indexOf(daylight.hora[0].lord);
  const previousWeekday = (w + 6) % 7;
  const previousFirst = weekdayHour(previousWeekday, table, varaLords) + 12;
  return {
    ...daylight,
    previousNight: {
      hora: Array.from({ length: 12 }, (_, i) => ({
        ...slot(previousSet, rise, i + 1, 12),
        lord: hora[(previousFirst + i) % hora.length],
      })),
      choghadiya: choghadiya(previousSet, rise, table.night_cycle, table.night_first_sun_through_sat[previousWeekday], table.night_step),
    },
    brahma: slot(previousSet, rise, ...table.brahma),
    hora: [
      ...daylight.hora,
      ...Array.from({ length: 12 }, (_, i) => ({
        ...slot(set, nextRise, i + 1, 12),
        lord: hora[(first + 12 + i) % hora.length],
      })),
    ],
    choghadiya: {
      day: daylight.choghadiya,
      night: choghadiya(
        set,
        nextRise,
        table.night_cycle,
        table.night_first_sun_through_sat[w],
        table.night_step,
      ),
    },
  };
}

export function horizonEvent(
  port: EphemerisPort,
  day: { start: number; end: number },
  body: 'sun' | 'moon',
  event: 'rise' | 'set',
  latitude: number,
  longitude: number,
  elevationM: number,
  method: SunriseMethod,
) {
  const jd = port.riseSet(
    day.start,
    body,
    event,
    latitude,
    longitude,
    elevationM,
    method,
  );
  return jd !== null && jd >= day.start && jd < day.end ? jd : null;
}
