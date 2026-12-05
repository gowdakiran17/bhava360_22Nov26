import { catalogue, type Locale } from '@bhava360/i18n';

type Interval = { startUtc: string; endUtc: string };

export function timeRangeFormatter(locale: Locale, timeZone: string) {
  const copy = catalogue(locale);
  const clock = new Intl.DateTimeFormat(locale, {
    timeZone, hour: 'numeric', minute: '2-digit', hour12: true,
  });
  const civil = new Intl.DateTimeFormat('en-CA', { timeZone, dateStyle: 'short' });
  const date = new Intl.DateTimeFormat(locale, { timeZone, month: 'short', day: 'numeric' });
  const time = (instant: Date) => clock.formatToParts(instant).map(({ type, value }) =>
    locale !== 'en' ? value : type === 'dayPeriod' ? value.toUpperCase() : value.replace(/\u202f/g, ' ')).join('');
  return ({ startUtc, endUtc }: Interval, showDates = false) => {
    const start = new Date(startUtc);
    const end = new Date(endUtc);
    const startDay = civil.format(start);
    const endDay = civil.format(end);
    const crossesMidnight = startDay !== endDay;
    const dayDistance = Date.parse(endDay) - Date.parse(startDay);
    const dated = crossesMidnight && (showDates || dayDistance !== 86_400_000);
    const label = (instant: Date) => dated ? date.format(instant) + ' ' + time(instant) : time(instant);
    const range = copy.timeRange.replace('{start}', label(start)).replace('{end}', label(end));
    return crossesMidnight && !dated ? copy.timeRangeNextDay.replace('{range}', range) : range;
  };
}
