import { catalogue, type Locale } from '@bhava360/i18n';
import type { NewClothesDTO } from '../../../../api/src/consumer/new-clothes';

export type ClothesCopy = ReturnType<typeof catalogue>;
export type PlanDisplay = {
  date: string;
  title: string;
  verdict: string;
  windows: { label: string; time: string; description: string }[];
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
  windows: { label: string; tone: string; value: string }[];
};

export function clothesDisplay(locale: Locale, data: NewClothesDTO | null) {
  const c = catalogue(locale);
  const soon = c.comingSoon;
  const fact = data?.feed?.day;
  const localDate = data?.localDate;
  const city = data?.city ?? '';
  const timeFormat = new Intl.DateTimeFormat(locale, {
    timeZone: data?.timeZone ?? 'UTC', hour: 'numeric', minute: '2-digit', hour12: true,
  });
  const time = (instant?: string | null) => instant ? timeFormat.format(new Date(instant)) : soon;
  const range = (window?: { startUtc: string; endUtc: string } | null) =>
    window ? time(window.startUtc) + '–' + time(window.endUtc) : soon;
  function civil(date: string, options: Intl.DateTimeFormatOptions) {
    return new Intl.DateTimeFormat(locale === 'en' ? 'en-IN' : locale, { ...options, timeZone: 'UTC' })
      .format(new Date(date + 'T12:00:00Z'));
  }
  const shortDate = { weekday: 'short', day: 'numeric', month: 'short' } as const;
  const plan: PlanDisplay = {
    date: localDate ? c.clothesTodayDate.replace('{date}', civil(localDate, shortDate)) : soon,
    title: soon,
    verdict: soon,
    windows: [
      { label: c.panAbhijit, time: range(fact?.windows?.abhijit), description: soon },
      { label: c.panRahu, time: range(fact?.windows?.rahu), description: soon },
    ],
    note: soon,
    upcomingTitle: c.clothesUpcoming,
    upcoming: (data?.feed?.upcoming ?? [null, null, null]).map(day => ({
      date: day?.date,
      weekday: day ? civil(day.date, { weekday: 'short' }) : '',
      day: day ? civil(day.date, { day: 'numeric' }) : '',
      reading: soon,
      detail: soon,
    })),
  };
  const compact: CompactDisplay = {
    date: localDate ? civil(localDate, { ...shortDate, weekday: 'long' }) : soon,
    localDate,
    month: fact?.masa ?? soon,
    city,
    title: soon,
    summary: soon,
    parts: [
      { label: c.homeTithi, value: fact ? (fact.paksha === 'krishna' ? c.panKrishna : c.panShukla) + ' ' + fact.tithi : soon, detail: soon },
      { label: c.homeNakshatra, value: fact?.nakshatra ?? soon, detail: soon },
      { label: c.homeYoga, value: fact?.yoga ?? soon, detail: soon },
      { label: c.clothesKarana, value: fact?.karana ?? soon, detail: soon },
    ],
    sky: [
      { label: c.panSunrise, value: time(fact?.sunriseUtc) },
      { label: c.panSunset, value: time(fact?.sunsetUtc) },
      { label: c.panMoonrise, value: time(fact?.moonriseUtc) },
      { label: c.panMoonset, value: time(fact?.moonsetUtc) },
    ],
    windows: [
      { label: c.panAbhijit, tone: 'good', value: range(fact?.windows?.abhijit) },
      { label: c.panRahu, tone: 'care', value: range(fact?.windows?.rahu) },
      { label: c.panYama, tone: 'calm', value: range(fact?.windows?.yamaganda) },
      { label: c.panGulika, tone: 'calm', value: range(fact?.windows?.gulika) },
    ],
  };
  return { plan, compact, city };
}
