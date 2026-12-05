import { catalogue, type Locale } from '@bhava360/i18n';
import type { LiveNames } from './live';
import { format } from './copy';

export function liveBirth(profile: LiveNames, locale: Locale) {
  const c = catalogue(locale);
  const { timeZone, birthInstantUtc, timePrecision, city: place } = profile;
  const date = new Date(birthInstantUtc);
  const day = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
    timeZone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
  const time =
    timePrecision === 'unknown'
      ? c.namesLiveUnknownTime
      : new Intl.DateTimeFormat(locale, {
          timeZone,
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        }).format(date);
  return {
    day,
    time,
    place,
    summary: format(c.namesBornSummary, { date: day, time, place }),
  };
}

export function liveSounds(live: LiveNames) {
  const feed = live.feed;
  return {
    en: feed?.sounds?.[feed.pada - 1] ?? null,
    kn: null,
    hi: null,
  };
}
