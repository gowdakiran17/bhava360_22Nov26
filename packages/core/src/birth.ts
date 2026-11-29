import { Temporal } from '@js-temporal/polyfill';

export function resolveBirth(
  date: string,
  time: string,
  zone: string,
  choice?: 'earlier' | 'later',
) {
  const local = Temporal.PlainDateTime.from(date + 'T' + time);
  const earlier = local.toZonedDateTime(zone, { disambiguation: 'earlier' });
  const later = local.toZonedDateTime(zone, { disambiguation: 'later' });
  if (!earlier.toPlainDateTime().equals(local)) throw new RangeError('invalid');
  if (!choice && earlier.epochMilliseconds !== later.epochMilliseconds)
    throw new RangeError('chooseTime');
  return (choice === 'later' ? later : earlier).toInstant().toString();
}

/** Parse a Gregorian civil day without an instant, zone, or implicit calendar. */
export function gregorianDay(value: string) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw new RangeError('Expected a Gregorian calendar day');
  const { year, month, day } = Temporal.PlainDate.from(value, { overflow: 'reject' });
  if (year < 1) throw new RangeError('Expected a positive Gregorian year');
  return { year, month, day };
}

/** First instant of a named civil day, including zones with midnight transitions. */
export function startOfCivilDay(value: string, zone: string) {
  if (!zone || /^[+-]/.test(zone)) throw new RangeError('Expected an IANA time zone');
  const day = Temporal.PlainDate.from(gregorianDay(value));
  const start = day.toZonedDateTime(zone);
  if (!start.toPlainDate().equals(day)) throw new RangeError('Civil day does not exist in this zone');
  return start.toInstant().toString();
}

/** Inclusive civil dates and half-open instant bounds of the containing calendar period. */
export function calendarWindow(value: string, period: 'day' | 'week' | 'month', zone: string) {
  const day = Temporal.PlainDate.from(gregorianDay(value));
  startOfCivilDay(value, zone);
  let first = day;
  if (period === 'week') first = day.subtract({ days: day.dayOfWeek - 1 });
  if (period === 'month') first = day.with({ day: 1 });
  const duration = period === 'month' ? { months: 1 } : { days: period === 'week' ? 7 : 1 };
  const next = first.add(duration);
  return {
    localStart: first.toString(),
    localEnd: next.subtract({ days: 1 }).toString(),
    startUtc: first.toZonedDateTime(zone).toInstant().toString(),
    endUtc: next.toZonedDateTime(zone).toInstant().toString(),
  };
}
