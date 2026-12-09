import { localizedDateTime } from '../../lib/time-range';
import type { Locale } from '@bhava360/i18n';
import type { FirstLookData } from './onboarding-views';
import { onboardingCopy } from './onboarding-views';

export type LookProfile = {
  id: string;
  display_name: string;
  local_date?: string;
  local_time?: string;
  iana_zone: string;
  time_precision: string;
  birth_city?: Record<Locale, string | null> | null;
};

export type LookChart = { profileId: string; chart: null | {
  lagna: { sign: { name: string | null } } | null;
  placements: { key: string; nakshatra: string | null }[];
  identity: { rising: string | null; moon: string | null };
} };

export type LookDasha = { profileId: string; feed: null | {
  main: { lord: string | null; end: string } | null;
  overview: { text: string | null };
} };

export function firstLookData(locale: Locale, profile: LookProfile, chart?: LookChart, dasha?: LookDasha): FirstLookData {
  const t = onboardingCopy(locale);
  const unknownTime = profile.time_precision === 'unknown';
  const natal = chart?.profileId === profile.id ? chart.chart : null;
  const periods = dasha?.profileId === profile.id ? dasha.feed : null;
  const main = periods?.main;
  const end = main?.end && new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
    month: 'short', year: 'numeric', timeZone: profile.iana_zone,
  }).format(new Date(main.end));
  const dateFields = { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' } as const;
  const formatBirth = locale === 'hi' ? localizedDateTime(locale, dateFields)
    : new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, dateFields).format;
  const date = profile.local_date && formatBirth(new Date(profile.local_date + 'T00:00:00Z'));
  const time = !unknownTime && profile.local_time && new Intl.DateTimeFormat(locale === 'en' ? 'en-IN' : locale, {
    hour: 'numeric', minute: '2-digit', hour12: locale === 'en', timeZone: 'UTC',
  }).formatToParts(new Date('2000-01-01T' + profile.local_time + 'Z'))
    .map(part => locale === 'en' && part.type === 'dayPeriod' ? part.value.toUpperCase() : part.value).join('');
  return {
    birth: [profile.display_name, date, time, profile.birth_city?.[locale]].filter(Boolean).join(' · '),
    rising: unknownTime ? null : natal?.lagna?.sign.name ?? null,
    risingNote: unknownTime ? null : natal?.identity.rising,
    star: natal?.placements.find(planet => planet.key === 'Moon')?.nakshatra ?? null,
    starNote: natal?.identity.moon,
    period: main?.lord && end ? t('first-look.period').replace('{planet}', main.lord).replace('{end}', end) : null,
    periodNote: periods?.overview.text,
    unknownTime,
  };
}
