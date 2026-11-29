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
