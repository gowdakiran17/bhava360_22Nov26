import { calendarWindow, resolveBirth } from '@bhava360/core';
import { projectMuhurta, type VedicTodayInput } from '@bhava360/engine-vedic';
import { catalogue, type Locale } from '@bhava360/i18n';
import type { AskIntent } from './ask-question';
import type { HomeProfile } from './home';
import { getVedicEngine, getVedicTodayEngine } from './runtime';

export type Range = { startUtc: string; endUtc: string };
export type RatedRange = Range & { tone: 'Supportive' | 'Steady' };
export type OtherDate = { date: string; tone: string; window: Range; matchesArea?: boolean };
type Calendar = Awaited<ReturnType<typeof getVedicEngine>>;
type Tone = ReturnType<Awaited<ReturnType<typeof getVedicTodayEngine>>['toneFacts']>;
type Entry<T> = { expires: number; value: T };
const tones = new Map<string, Entry<Tone>>();
const panchangs = new Map<string, Entry<ReturnType<Calendar['computePanchang']>>>();
type Election = ReturnType<Calendar['computeMuhurta']>['admin']['ranked'];
const dailyTimings = new Map<string, Entry<ReturnType<Awaited<ReturnType<typeof getVedicTodayEngine>>['timingFacts']>>>();
const elections = new Map<string, Entry<Election>>();

function cached<T>(cache: Map<string, Entry<T>>, key: string, compute: () => T) {
  const now = Date.now();
  const entry = cache.get(key);
  if (entry && entry.expires > now) return entry.value;
  const value = compute();
  if (cache.size >= 256) cache.delete(cache.keys().next().value!);
  cache.set(key, { expires: now + 86_400_000, value });
  return value;
}

export function matchesArea(segment: Tone['selected'], area: AskIntent['area']) {
  return segment.tone === 'Supportive' && (!area || segment.antarFocus?.areas.includes(area) ||
    Object.values(segment.contactAreas).includes(area));
}

export function askPanchang(calendar: Calendar, profile: HomeProfile, date: string) {
  const { timingCity } = timingInput(profile, date);
  return cached(panchangs, JSON.stringify([profile.id, date, timingCity]), () =>
    calendar.computePanchang({ ...timingCity, instantUtc: resolveBirth(date, '12:00', profile.timeZone) }));
}

export function timingInput(profile: HomeProfile, localDate: string): VedicTodayInput {
  const { latitude, longitude, timeZone, birthInstantUtc, timePrecision } = profile;
  const timingCity = { latitude, longitude, timeZone };
  return { ...timingCity, birthInstantUtc, timePrecision, timingCity, localDate };
}

export function localBand(startUtc: string, timeZone: string) {
  const hour = Number(new Intl.DateTimeFormat('en', { hour: 'numeric', hourCycle: 'h23', timeZone })
    .format(new Date(startUtc)));
  return hour < 11 ? 0 : hour < 15 ? 1 : 2;
}

export function goodDaylight(panchang: ReturnType<Calendar['computePanchang']>, exclusions: Range[]) {
  const { windows, sunsetUtc } = panchang;
  if (!windows || !sunsetUtc) return [];
  const candidates = [
    ...windows.choghadiya.day.filter(w => ['amrit', 'shubh', 'labh'].includes(w.label)),
    ...windows.hora.filter(w => ['jupiter', 'venus', 'mercury', 'moon'].includes(w.lord) && Date.parse(w.startUtc) < Date.parse(sunsetUtc)),
  ];
  const ranges = candidates.map(({ startUtc, endUtc }) => ({ startUtc, endUtc }));
  return exclusions.reduce((pieces, block) => pieces.flatMap(piece => {
    if (Date.parse(piece.endUtc) <= Date.parse(block.startUtc) ||
        Date.parse(block.endUtc) <= Date.parse(piece.startUtc)) return [piece];
    return [
      { startUtc: piece.startUtc, endUtc: block.startUtc },
      { startUtc: block.endUtc, endUtc: piece.endUtc },
    ].filter(w => Date.parse(w.endUtc) - Date.parse(w.startUtc) >= 20 * 60_000);
  }), ranges);
}

export function activityWindows(
  calendar: Calendar, profile: HomeProfile, localDate: string, activity: NonNullable<AskIntent['activity']>,
  approved: ReadonlySet<string>, locale: Locale, environment: string,
) {
  const input = timingInput(profile, localDate);
  const day = calendarWindow(localDate, 'day', profile.timeZone);
  const ranked = cached(elections, JSON.stringify([profile.id, input, activity]), () =>
    calendar.computeMuhurta({
      ...input.timingCity, city: profile.city, activity, startUtc: day.startUtc, endUtc: day.endUtc,
      participants: [{ ...input, chartId: profile.id }],
    }).admin.ranked.filter(w => w.tone === 'Supportive' || w.tone === 'Steady'));
  const rules = new Set(approved);
  if (environment === 'test') for (const window of ranked) {
    rules.add(window.convention.activityProfile);
    rules.add('vedic.muhurta.window-' + window.tone!.toLowerCase());
  }
  return (['Supportive', 'Steady'] as const).flatMap(tone =>
    projectMuhurta({ admin: { windows: [], ranked: ranked.filter(w => w.tone === tone) } }, rules, locale)
      .map(w => ({ tone, startUtc: new Date(w.startLocal).toISOString(), endUtc: new Date(w.endLocal).toISOString() })));

}

export async function otherAskDates(
  profile: HomeProfile, date: string, intent: AskIntent, locale: Locale,
  approved: ReadonlySet<string>, environment: string, startOffset = 1, lastOffset = 7,
): Promise<OtherDate[]> {
  if (profile.timePrecision === 'unknown' || intent.boundary) return [];
  const [today, calendar] = await Promise.all([getVedicTodayEngine(), getVedicEngine()]);
  const origin = Date.parse(date + 'T00:00:00Z');
  const options = [];
  for (let offset = startOffset; offset <= lastOffset; offset++) {
    const civilDate = new Date(origin + offset * 86_400_000).toISOString().slice(0, 10);
    const input = timingInput(profile, civilDate);
    const key = JSON.stringify([profile.id, input]);
    const tone = cached(tones, key, () => today.toneFacts(input));
    if (tone.facts.dayTone === 'Supportive') {
      options.push({ date: civilDate, key, tone, relevant: matchesArea(tone.selected, intent.area) });
    }
  }
  options.sort((a, b) => Number(Boolean(b.relevant)) - Number(Boolean(a.relevant)));
  const result: OtherDate[] = [];
  for (const option of options) {
    const { date: civilDate, key, tone } = option;
    const panchang = askPanchang(calendar, profile, civilDate);
    const fits = (w: Range) => tone.facts.segments.some(s => matchesArea(s, intent.area) &&
      Date.parse(s.startUtc) < Date.parse(w.endUtc) && Date.parse(w.startUtc) < Date.parse(s.endUtc));
    const span = (w: Range) => Date.parse(w.endUtc) - Date.parse(w.startUtc);
    let window: Range | undefined;
    if (intent.activity) {
      window = activityWindows(calendar, profile, civilDate, intent.activity, approved, locale, environment)
        .find(w => w.tone === 'Supportive' && panchang.sunriseUtc && panchang.sunsetUtc &&
          Date.parse(w.startUtc) >= Date.parse(panchang.sunriseUtc) && Date.parse(w.endUtc) <= Date.parse(panchang.sunsetUtc));
    } else {
      const timing = cached(dailyTimings, key, () => today.timingFacts(tone));
      window = timing.bestTime ?? goodDaylight(panchang, timing.avoidWindows)
        .sort((a, b) => Number(fits(b)) - Number(fits(a)) || span(b) - span(a))[0];
    }
    if (window) {
      const { startUtc, endUtc } = window;
      result.push({
        date: civilDate, tone: catalogue(locale).askPlainSupportive,
        window: { startUtc, endUtc }, matchesArea: Boolean(option.relevant),
      });
    }
    if (result.length === 3) break;
  }
  return result;
}
