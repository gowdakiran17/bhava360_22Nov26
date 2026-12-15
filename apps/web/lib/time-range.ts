import { catalogue, formatCivilClock, type Locale } from '@bhava360/i18n';

const hindiMonths = ['जन', 'फ़र', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुल', 'अग', 'सितं', 'अक्टू', 'नव', 'दिसं'];
type Interval = { startUtc: string; endUtc: string };

export function localizedDateTime(locale: Locale, options: Intl.DateTimeFormatOptions) {
  const { dateStyle: style, timeStyle, hour12, hourCycle, ...rest } = options;
  const fields: Intl.DateTimeFormatOptions = style ? {
    weekday: style === 'full' ? 'long' : undefined,
    day: 'numeric', month: style === 'medium' && locale !== 'kn' ? 'short' : 'long', year: 'numeric',
  } : {};
  const clock: Intl.DateTimeFormatOptions = options.hour || timeStyle ? {
    hour: 'numeric', minute: '2-digit', hourCycle: 'h23',
  } : {};
  const abbreviated = locale === 'hi' && (fields.month ?? rest.month) === 'short';
  const monthNumber = abbreviated
    ? new Intl.DateTimeFormat('en', { month: 'numeric', timeZone: options.timeZone })
    : undefined;
  const formatter = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
    ...rest, ...fields, ...clock,
    month: fields.month ?? (rest.month === 'short' && locale !== 'en' ? 'long' : rest.month),
    weekday: locale === 'hi' && rest.weekday === 'short' ? 'long' : fields.weekday ?? rest.weekday,
    numberingSystem: 'latn',
  });

  return (instant: Date | number) => {
    const parts = formatter.formatToParts(instant);
    const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(item => item.type === type)?.value;
    const month = monthNumber ? hindiMonths[Number(monthNumber.format(instant)) - 1] : part('month');
    const date = [part('day'), month, part('year')].filter(Boolean).join(' ');
    const weekday = part('weekday');
    const hour = part('hour');
    const minutes = part('minute');
    const seconds = part('second');
    const time = hour && [formatCivilClock(locale, Number(hour), minutes!, seconds), part('timeZoneName')]
      .filter(Boolean).join(' ');
    const calendar = [weekday, date].filter(Boolean).join(' ');
    return [calendar, time].filter(Boolean).join(', ');
  };
}

/** The galleries store clock labels with an optional shared period after a range. */
export function sampleClock(locale: Locale, label: string) {
  if (locale === 'en') return label;
  const sharedPeriod = label.match(/\b(?:AM|PM)\b$/i)?.[0];
  if (!sharedPeriod) return label;
  return label.replace(/(\d{1,2}):(\d{2})(?:\s*(AM|PM)\b)?/gi, (_match, hour, minute, period) =>
    formatCivilClock(locale, Number(hour) % 12 + ((period ?? sharedPeriod).toUpperCase() === 'PM' ? 12 : 0), minute));
}

export function timeRangeFormatter(locale: Locale, timeZone: string) {
  const copy = catalogue(locale);
  const time = localizedDateTime(locale, { timeZone, hour: 'numeric', minute: '2-digit' });
  const civil = new Intl.DateTimeFormat('en-CA', { timeZone, dateStyle: 'short' });
  const date = localizedDateTime(locale, { timeZone, month: 'short', day: 'numeric' });
  const fullDate = localizedDateTime(locale, { timeZone, month: 'short', day: 'numeric', year: 'numeric' });
  return ({ startUtc, endUtc }: Interval, showDates: boolean | 'always' = false) => {
    const start = new Date(startUtc);
    const end = new Date(endUtc);
    const startDay = civil.format(start);
    const endDay = civil.format(end);
    const crossesMidnight = startDay !== endDay;
    const dayDistance = Date.parse(endDay) - Date.parse(startDay);
    const dated = crossesMidnight && (Boolean(showDates) || dayDistance !== 86_400_000);
    const label = (instant: Date, withDate: boolean) =>
      withDate ? (showDates === 'always' ? fullDate(instant) : date(instant)) + ' ' + time(instant) : time(instant);
    const range = copy.timeRange.replace('{start}', label(start, dated || showDates === 'always'))
      .replace('{end}', label(end, dated));
    return crossesMidnight && !dated ? copy.timeRangeNextDay.replace('{range}', range) : range;
  };
}

export function compactTimeRange(locale: Locale, timeZone: string, range: Interval) {
  const time = localizedDateTime(locale, { timeZone, hour: 'numeric' });
  const start = time(new Date(range.startUtc));
  const end = time(new Date(range.endUtc));
  const suffix = end.match(/ (AM|PM)$/)?.[0];
  return (suffix && start.endsWith(suffix) ? start.slice(0, -suffix.length) : start) + '-' + end;
}

export function limbEndFormatter(locale: Locale, timeZone: string, nextSunriseUtc: string | null) {
  const time = localizedDateTime(locale, { timeZone, hour: 'numeric' });
  const date = localizedDateTime(locale, { timeZone, weekday: 'short', day: 'numeric', month: 'short' });
  return (endUtc: string) => {
    const end = new Date(endUtc);
    const rounded = Math.round(+end / 60000) * 60000;
    return time(rounded) + (nextSunriseUtc && +end >= Date.parse(nextSunriseUtc) ? ', ' + date(end) : '');
  };
}
