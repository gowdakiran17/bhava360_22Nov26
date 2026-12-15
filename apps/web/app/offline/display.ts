import type { Locale } from '@bhava360/i18n';
import type { PanchangDTO } from '../../../api/src/consumer/panchang';
import { localizedDateTime, timeRangeFormatter } from '../../lib/time-range';

export function offlinePanchang(data: PanchangDTO | undefined, locale: Locale) {
  if (!data?.feed) return;
  const { city, feed, timeZone, localDate } = data;
  const date = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
    weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC',
  }).format(new Date(localDate + 'T12:00:00Z'));
  const time = localizedDateTime(locale, { hour: 'numeric', minute: '2-digit', timeZone });
  return {
    date, city,
    sun: [feed.sunriseUtc, feed.sunsetUtc].every(Boolean)
      ? [feed.sunriseUtc!, feed.sunsetUtc!].map(value => time(new Date(value))).join(' · ') : undefined,
    tithi: feed.tithi.name,
    rahu: feed.windows?.rahu ? timeRangeFormatter(locale, timeZone)(feed.windows.rahu) : undefined,
  };
}
