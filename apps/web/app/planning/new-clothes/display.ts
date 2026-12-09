import { localizedDateTime } from '../../../lib/time-range';
import { catalogue, type Locale } from '@bhava360/i18n';
import { groupDates, windowTime } from '../dates/live-results';
import type { NewClothesDTO } from '../../../../api/src/consumer/new-clothes';

export type ClothesCopy = ReturnType<typeof catalogue>;
export type PlanDisplay = {
  date: string;
  title: string;
  verdict: string;
  windows: { id?: string; label: string; time: string; description: string }[];
  note: string;
  upcomingTitle: string;
  upcoming: { weekday: string; date?: string; day: number | string; reading: string; detail: string }[];
};
export type CompactDisplay = {
  date: string;
  localDate?: string;
  month: string;
  city: string;
  title: string;
  summary: string;
  parts: { label: string; value: string; detail: string }[];
  sky: { label: string; value: string }[];
  windows: { label: string; tone: string; value: string; detail?: string }[];
};

export function clothesDisplay(locale: Locale, data: NewClothesDTO | null) {
  const c = catalogue(locale);
  const feed = data?.feed;
  const fact = feed?.day;
  const localDate = data?.localDate;
  const city = data?.city ?? '';
  const zone = data?.timeZone ?? 'UTC';
  const timeFormat = new Intl.DateTimeFormat(locale, {
    timeZone: zone, hour: 'numeric', minute: '2-digit', hour12: locale === 'en',
  });
  const time = (instant?: string | null) => instant ? timeFormat.format(new Date(instant)) : '';
  const range = (window?: { startUtc: string; endUtc: string } | null) =>
    window ? time(window.startUtc) + '–' + time(window.endUtc) : '';
  function civil(date: string, options: Intl.DateTimeFormatOptions) {
    const day = new Date(date + 'T12:00:00Z');
    const fields = { ...options, timeZone: 'UTC' };
    return locale === 'hi' ? localizedDateTime(locale, fields)(day)
      : new Intl.DateTimeFormat(locale === 'en' ? 'en-IN' : locale, fields).format(day);
  }
  const shortDate = { weekday: 'short', day: 'numeric', month: 'short' } as const;
  const verdict = fact?.verdict;
  const windows = [...(fact?.purchaseWindows ?? [])].sort((a, b) => a.startLocal.localeCompare(b.startLocal));
  const grouped = [...groupDates(windows).values()].flatMap(days => [...days.values()].flatMap(day => day.windows));
  const panchangWindows = [
    { label: c.panAbhijit, tone: 'good', value: range(fact?.windows?.abhijit), detail: feed?.notes?.abhijit },
    { label: c.panRahu, tone: 'care', value: range(fact?.windows?.rahu), detail: feed?.notes?.rahu },
    { label: c.panYama, tone: 'calm', value: range(fact?.windows?.yamaganda) },
    { label: c.panGulika, tone: 'calm', value: range(fact?.windows?.gulika) },
  ].filter(row => row.value);
  const shownDescriptions = new Set([verdict?.user_text]);
  const plan: PlanDisplay = {
    date: localDate ? c.clothesTodayDate.replace('{date}', civil(localDate, shortDate)) : '',
    title: c.clothesPurchaseTiming,
    verdict: verdict?.localized_tone ?? '',
    windows: [
      ...grouped.map(window => {
        const description = shownDescriptions.has(window.user_text) ? '' : window.user_text;
        shownDescriptions.add(window.user_text);
        return { id: window.startLocal, label: c.clothesPurchaseWindow, time: windowTime(window, locale, zone), description };
      }),
      ...panchangWindows.filter(row => row.detail).map(({ label, value, detail }) =>
        ({ label, time: value, description: detail ?? '' })),
    ],
    note: verdict?.user_text ?? c.clothesNoWindow,
    upcomingTitle: c.clothesUpcoming,
    upcoming: (feed?.upcoming ?? []).map(day => ({
      date: day.date,
      weekday: civil(day.date, { weekday: 'short' }),
      day: civil(day.date, { day: 'numeric' }),
      reading: day.facts?.verdict?.localized_tone ?? c.clothesNoWindow,
      detail: day.facts?.verdict ? windowTime(day.facts.verdict, locale, zone) : '',
    })),
  };
  const compact: CompactDisplay = {
    date: localDate ? civil(localDate, { ...shortDate, weekday: 'long' }) : '',
    localDate,
    month: fact?.masa === 'margashirsha' ? c.clothesMargashirsha : fact?.masa ?? '',
    city,
    title: c.clothesPurchaseTiming,
    summary: verdict ? [verdict.localized_tone, windowTime(verdict, locale, zone)].join(' · ') : c.clothesNoWindow,
    parts: fact ? [
      { label: c.homeTithi, value: (fact.paksha === 'krishna' ? c.panKrishna : c.panShukla) + ' ' + fact.tithi, detail: feed?.notes?.tithi ?? '' },
      { label: c.homeNakshatra, value: fact.nakshatra, detail: feed?.notes?.nakshatra ?? '' },
      { label: c.homeYoga, value: fact.yoga, detail: feed?.notes?.yoga ?? '' },
      { label: c.clothesKarana, value: fact.karana, detail: feed?.notes?.karana ?? '' },
    ] : [],
    sky: [
      { label: c.panSunrise, value: time(fact?.sunriseUtc) },
      { label: c.panSunset, value: time(fact?.sunsetUtc) },
      { label: c.panMoonrise, value: time(fact?.moonriseUtc) },
      { label: c.panMoonset, value: time(fact?.moonsetUtc) },
    ].filter(row => row.value),
    windows: panchangWindows,
  };
  return { plan, compact, city };
}
