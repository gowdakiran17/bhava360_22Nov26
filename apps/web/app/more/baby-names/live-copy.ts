import { localizedDateTime } from '../../../lib/time-range';
import { catalogue, type Locale } from '@bhava360/i18n';
import type { LiveNames } from './live';
import { optionalDate } from '../../../lib/optional-date';
import { format } from './copy';

export function liveBirth(profile: LiveNames, locale: Locale) {
  const c = catalogue(locale);
  const { timeZone, birthInstantUtc, timePrecision, city: place } = profile;
  const date = optionalDate(birthInstantUtc);
  const fields = { day: 'numeric', month: 'short', year: 'numeric', timeZone } as const;
  const day = date && (locale === 'hi' ? localizedDateTime(locale, fields)(date)
    : new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, fields).format(date));
  const time =
    timePrecision === 'unknown'
      ? c.namesLiveUnknownTime
      : date && new Intl.DateTimeFormat(locale, {
          timeZone,
          hour: 'numeric',
          minute: '2-digit',
          hour12: locale === 'en',
        }).format(date);
  return {
    day,
    time,
    place,
    summary: day && time ? format(c.namesBornSummary, { date: day, time, place }) : place,
  };
}
