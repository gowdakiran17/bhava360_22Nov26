import { catalogue, type Locale } from '@bhava360/i18n';
import type { LiveNames } from './live';
import { optionalDate } from '../../../lib/optional-date';
import { format } from './copy';

export function liveBirth(profile: LiveNames, locale: Locale) {
  const c = catalogue(locale);
  const { timeZone, birthInstantUtc, timePrecision, city: place } = profile;
  const date = optionalDate(birthInstantUtc);
  const day = date && new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
    timeZone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
  const time =
    timePrecision === 'unknown'
      ? c.namesLiveUnknownTime
      : date && new Intl.DateTimeFormat(locale, {
          timeZone,
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        }).format(date);
  return {
    day,
    time,
    place,
    summary: day && time ? format(c.namesBornSummary, { date: day, time, place }) : place,
  };
}
