import { catalogue, type Locale } from '@bhava360/i18n';
import { limbEndFormatter, localizedDateTime, timeRangeFormatter } from '../../../lib/time-range';
import type { CSSProperties } from 'react';
import type { PanchangDTO } from '../../../../api/src/consumer/panchang';

export type Copy = ReturnType<typeof catalogue>;
export type OpenSheet = (title: string) => void;
export type WeekDay = { date: string; short: string; day: string; label: string; tone?: 'supportive' | 'steady' | 'takeCare' };
export type WindowRow = { label: string; time: string; text: string; tone: string; earlier?: boolean };
export type FestivalRow = { id: string; day: string; date: string; title: string; text: string; fast?: boolean };
export type Display = {
  copy: Copy;
  date: string;
  today?: string;
  city?: string;
  profileId?: string;
  parts?: Record<string, { name: string; times: string | null; meaning?: string }>;
  tithiGuidance?: string[];
  times: readonly [string, string, string, string];
  moonriseDay?: string;
  week: WeekDay[];
  good: WindowRow[];
  quiet: WindowRow[];
  festivals: FestivalRow[];
  tithiTimes: readonly [string, string];
  tithiDates: readonly [string, string];
  sample?: boolean;
  ai?: boolean;
  timeline?: Record<string, CSSProperties>;
  partDay: string;
  varaMeaning?: string;
  tithiGlyph: string;
  tithiProgress?: string;
  waxing?: boolean;
};

export function liveDisplay(data: PanchangDTO, locale: Locale): Display | null {
  const p = data.feed;
  if (!p) return null;
  const base = catalogue(locale);
  const c = { ...base };
  const { timeZone, localDate } = data;
  const absent = c.panNoTime;
  const timeFormat = localizedDateTime(locale, { timeZone, hour: 'numeric', minute: '2-digit', hour12: true });
  const time = (instant: string | null) => instant ? timeFormat(new Date(instant)) : absent;
  function civil(date: string, options: Intl.DateTimeFormatOptions) {
    return localizedDateTime(locale, { ...options, timeZone: 'UTC' })(new Date(date + 'T12:00:00Z'));
  }
  const dateLabel = (date: string) => civil(date, { weekday: 'short', day: 'numeric', month: 'short' });
  const dateFormat = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const instantDate = (instant: string) => {
    const parts = dateFormat.formatToParts(new Date(instant));
    return ['year', 'month', 'day'].map(key => parts.find(part => part.type === key)?.value).join('-');
  };
  const shortTimeRange = (w: { startUtc: string; endUtc: string }) => time(w.startUtc) + '–' + time(w.endUtc);
  const range = timeRangeFormatter(locale, timeZone);
  const phase = p.paksha === 'krishna' ? c.panWaningMoon : c.panWaxingMoon;
  c.panDayDate = civil(localDate, { weekday: 'long', day: 'numeric', month: 'long' });
  c.panHeroDetail = civil(localDate, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) + ' · ' + data.city;
  const paksha = p.paksha === 'krishna' ? c.panKrishna : c.panShukla;
  const masa = p.masa === 'margashirsha' ? c.clothesMargashirsha : p.masa;
  c.panMasa = masa ? masa + ' · ' + paksha + ' ' + c.panPaksha : absent;
  c.panMoonAlt = phase;
  c.panDots = c.panDotsLive.replace('{name}', data.name);
  c.panNow = c.panNowAlt = c.panNowLive.replace('{time}', time(data.instantUtc));
  c.panMoonNext = c.panNextStar;
  c.panAllDec = c.panAllMonth.replace('{month}', civil(localDate, { month: 'long' }));
  c.panRemind = c.panRemindLive;
  c.panWaning = p.solarCalendar ? phase + ' · ' + p.solarCalendar : phase;
  c.panDaylight = p.sunriseUtc && p.sunsetUtc
    ? c.panDaylightLive.replace('{duration}', duration(p.sunriseUtc, p.sunsetUtc, locale))
    : absent;
  const endTime = limbEndFormatter(locale, data.timeZone, p.nextSunriseUtc);
  const until = (end: string) => c.panUntilTime.replace('{time}', endTime(end));
  const firstYoga = p.sunriseYoga ?? p.yoga;
  const nextYoga = p.nextYoga;
  const sunriseYoga = [until(firstYoga.endUtc),
    nextYoga && c.panThenLimb.replace('{name}', nextYoga.name).replace('{time}', endTime(nextYoga.endUtc))]
    .filter(Boolean).join(', ');
  c.panTithiTitle = p.tithi.name;
  c.panNakshatraTitle = p.nakshatra.name;
  c.panYogaTitle = firstYoga.name;
  c.panKaranaTitle = p.karana.name;
  c.panVaraTitle = p.vara ?? absent;
  for (const [part, limb] of [['Tithi', p.tithi], ['Nakshatra', p.nakshatra], ['Karana', p.karana]] as const)
    c[`pan${part}Text`] = until(limb.endUtc);
  c.panYogaText = sunriseYoga;
  const varaInterval = p.varaInterval && Date.parse(p.varaInterval.startUtc) < Date.parse(p.varaInterval.endUtc)
    ? p.varaInterval : null;
  const beforeSunrise = p.sunriseUtc && Date.parse(data.instantUtc) < Date.parse(p.sunriseUtc);
  const varaMeaning = beforeSunrise && p.sunriseUtc && p.vara
    ? c.panBeforeVara.replace('{day}', civil(localDate, { weekday: 'long' }))
      .replace('{time}', time(p.sunriseUtc)).replace('{vara}', p.vara)
    : c.panSunriseDay;
  c.panVaraText = varaInterval ? range(varaInterval, true) : absent;
  c.panSuitsText = p.suits ?? c.panNoData;
  c.panSuitsNote = '';
  c.panMoonTitle = p.nakshatra.name;
  c.panMoonDates = [p.nakshatra.startUtc, p.nakshatra.endUtc]
    .map(instant => dateLabel(instantDate(instant)) + ', ' + time(instant)).join(' – ');
  c.panMoonText = p.moonNote ?? (p.hasBirthTime === false ? c.planNoBirthTime : c.panNoData);
  c.panNowNote = time(data.instantUtc);
  c.panAlso = p.abhijitExcluded ? c.panWednesdayAbhijit : '';
  c.panConvention = c.panTimesCity.replace('{city}', data.city);
  c.panFestivalIntro = p.festivals.length ? '' : c.panNoFestivalDay;
  c.panTechnicalHint = '';
  c.panDuration = duration(p.tithi.startUtc, p.tithi.endUtc, locale);
  c.panMeaningText = p.meanings?.tithi ?? c.panNoData;
  c.panKeepText = p.tithiNote ?? c.panNoData;
  const [firstKarana, secondKarana] = p.karanas ?? [];
  c.panVanija = firstKarana?.name ?? absent;
  c.panUntilVanija = firstKarana ? shortTimeRange(firstKarana) : absent;
  c.panVishti = secondKarana?.name ?? absent;
  c.panUntilVishti = secondKarana ? shortTimeRange(secondKarana) : absent;
  c.panNextTithiName = p.nextTithi?.name ?? absent;
  c.panFromEkadashi = p.nextTithi ? shortTimeRange(p.nextTithi) : absent;
  c.panKrishna = paksha;
  c.panWaningMoon = phase;
  c.panForAsha = c.panMoonNote;
  c.panForAshaText = p.moonNote ?? (p.hasBirthTime === false ? c.planNoBirthTime : c.panNoData);
  const dayLabels = [c.panMo, c.panTu, c.panWe, c.panTh, c.panFr, c.panSa, c.panSu];
  const tone = { Supportive: 'supportive', Steady: 'steady', 'Take care': 'takeCare' } as const;
  const monday = new Date(localDate + 'T12:00:00Z');
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday.getTime() + index * 86400000).toISOString().slice(0, 10);
    const dayTone = p.week.find(day => day.date === date)?.tone;
    return { date, short: dayLabels[index], day: civil(date, { day: 'numeric' }),
      label: dateLabel(date), tone: dayTone ? tone[dayTone] : undefined };
  });
  c.panWeek = civil(week[0].date, { day: 'numeric', month: 'short' }) + ' – '
    + civil(week[6].date, { day: 'numeric', month: 'short' });
  const windows = p.windows;
  const details = (limb: { name: string; startUtc: string; endUtc: string }, meaning?: string) => ({
    name: limb.name, times: [limb.startUtc, limb.endUtc]
      .map(instant => dateLabel(instantDate(instant)) + ', ' + time(instant)).join(' – '),
    meaning: meaning?.replace(/[೦-೯०-९]/g, digit => String(digit.charCodeAt(0) - (digit < '೦' ? 0x0966 : 0x0ce6))),
  });
  function row(label: string, window: { startUtc: string; endUtc: string; text?: string | null } | null | undefined, tone: string, meaning?: string) {
    return {
      label, time: window ? range(window) : absent, text: meaning ?? window?.text ?? (tone === 'quiet' && window ? c.panQuietNote : ''), tone,
      earlier: tone === 'earlier' && !!window && Date.parse(window.endUtc) <= Date.parse(data.instantUtc),
    };
  }
  const timeline: Record<string, CSSProperties> = {};
  if (p.sunriseUtc && p.sunsetUtc) {
    const start = Date.parse(p.sunriseUtc);
    const span = Date.parse(p.sunsetUtc) - start;
    if (span > 0) {
      const position = (instant: string) => 100 * (Date.parse(instant) - start) / span;
      for (const [name, w] of Object.entries({
        yama: windows?.yamaganda, gulika: windows?.gulika, abhijit: windows?.abhijit, rahu: windows?.rahu,
      })) {
        if (w) timeline[name] = { left: position(w.startUtc) + '%', width: position(w.endUtc) - position(w.startUtc) + '%' };
      }
      const now = position(data.instantUtc);
      if (now >= 0 && now <= 100) timeline.now = { left: now + '%' };
    }
  }
  return {
    profileId: data.profileId,
    today: instantDate(new Date().toISOString()),
    city: data.city,
    tithiGuidance: p.tithiGuidance,
    parts: {
      [c.panNakshatra]: details(p.nakshatra, p.meanings?.nakshatra),
      [c.panYoga]: { ...details(firstYoga, p.meanings?.yoga), times: sunriseYoga },
      [c.panKarana]: details(p.karana, p.meanings?.karana),
      [c.panVara]: { name: p.vara ?? absent, times: varaInterval ? range(varaInterval, true) : null, meaning: varaMeaning },
      [c.panNextStar]: p.nextNakshatra ? details(p.nextNakshatra, p.meanings?.nakshatra) : { name: absent, times: null },
    },
    copy: c, date: localDate, varaMeaning, times: [time(p.sunriseUtc), time(p.sunsetUtc), time(p.moonsetUtc), time(p.moonriseUtc)],
    week, partDay: varaInterval ? civil(instantDate(varaInterval.startUtc), { weekday: 'short' }) : absent, tithiGlyph: new Intl.NumberFormat(locale, { numberingSystem: 'latn' }).format(p.tithi.day), timeline,
    ai: Boolean(p.aiLine), waxing: p.paksha === 'shukla',
    tithiProgress: (100 * (Date.parse(data.instantUtc) - Date.parse(p.tithi.startUtc))
      / (Date.parse(p.tithi.endUtc) - Date.parse(p.tithi.startUtc))) + '%',
    tithiTimes: [time(p.tithi.startUtc), endTime(p.tithi.endUtc)],
    tithiDates: [dateLabel(instantDate(p.tithi.startUtc)), dateLabel(instantDate(p.tithi.endUtc))],
    good: [row(c.panBrahma, windows?.brahma, 'earlier'), ...(p.abhijitExcluded ? [] : [row(c.panAbhijit, windows?.abhijit, 'good', c.panAbhijitMeaning)]), ...(Array.isArray(windows?.amritKalam) ? windows.amritKalam : []).map(window => row(c.panAmrit, window, 'early'))],
    quiet: [row(c.panRahu, windows?.rahu, 'quiet', c.panRahuMeaning), row(c.panYama, windows?.yamaganda, 'quiet', c.panYamaMeaning),
      row(c.panGulika, windows?.gulika, 'quiet', c.panGulikaMeaning), ...(windows?.durmuhurta ?? []).map(window => row(c.panDurmuhurta, window, 'quiet'))],
    festivals: p.festivals.map(festival => ({
      id: festival.id, day: civil(festival.date, { weekday: 'short' }),
      date: civil(festival.date, { day: 'numeric' }), title: festival.name, text: time(festival.startUtc),
    })),
  };
}

function duration(start: string, end: string, locale: Locale) {
  const minutes = Math.round((Date.parse(end) - Date.parse(start)) / 60000);
  const hours = new Intl.NumberFormat(locale, { numberingSystem: 'latn', style: 'unit', unit: 'hour', unitDisplay: 'short' });
  const mins = new Intl.NumberFormat(locale, { numberingSystem: 'latn', style: 'unit', unit: 'minute', unitDisplay: 'short' });
  return [Math.floor(minutes / 60) ? hours.format(Math.floor(minutes / 60)) : '', mins.format(minutes % 60)].filter(Boolean).join(' ');
}
