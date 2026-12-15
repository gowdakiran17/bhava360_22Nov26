import { calendarDate, localDayBounds, resolveBirth, startOfCivilDay } from '@bhava360/core';
import { mergeFestivalEntries, type Locale } from '@bhava360/i18n';
import { message } from '@bhava360/interpretation';
import type { HomeProfile } from './home';
import { homeWindows, overlaps } from './home-precedence';
export { overlaps } from './home-precedence';
import { buildPanchangPlus } from './panchang-plus';
import { buildFestivals } from './festivals';
import { buildEclipses } from './eclipses';
import { getConsumerTodayFacts, getVedicEngine } from './runtime';

type Today = Awaited<ReturnType<typeof getConsumerTodayFacts>>['today'];
type Range = { startUtc: string; endUtc: string };
export function homeDayTone(today: Today): 'Supportive' | 'Steady' | 'Take care' {
  const point = Date.parse(today.convention.anchorUtc);
  const segment = today.segments.find(row => Date.parse(row.startUtc) <= point && point < Date.parse(row.endUtc));
  if (segment?.chandrashtama) return 'Take care';
  if (segment?.taraDirection !== 'support') return 'Steady';
  return segment.chandraDirection === 'support' ? 'Supportive' : 'Steady';
}
export function publicSegments(segments: Today['segments']) {
  return segments.map(({ startUtc, endUtc, taraDirection, chandraDirection, chandrashtama }) =>
    ({ startUtc, endUtc, taraDirection, chandraDirection, chandrashtama }));
}

export function permitsPersonalTiming(window: Range, segments: ReturnType<typeof publicSegments>) {
  return !segments.some(segment => overlaps(window, segment) &&
    (segment.taraDirection === 'caution' || segment.chandraDirection === 'caution' || segment.chandrashtama));
}

export function todayCopy(locale: Locale, key: string) {
  return message('modules/home/copy.yaml#messages/today-' + key, locale) ?? null;
}

export async function homeTodayCalendar(
  profile: HomeProfile, today: Today, instantUtc: string, locale: Locale,
  approved: ReadonlySet<string>, environment: string, lifeArea = false,
) {
  const { timeZone, latitude, longitude } = profile;
  const now = new Date(instantUtc);
  const localDate = calendarDate({ instantUtc, timeZone });
  const dayStart = new Date(startOfCivilDay(localDate, timeZone));
  const dateAt = (i: number) => localDayBounds(instantUtc, timeZone, i).date;
  const nextMonth = dateAt(30).slice(0, 7);
  const [plus, ...festivals] = await Promise.all([
    buildPanchangPlus(profile, 'yogas', locale, approved, true, environment, null, dayStart),
    ...[...new Set([localDate.slice(0, 7), nextMonth])].map(month =>
      buildFestivals(profile, month, true, environment, null, now)),
  ]);
  const eclipse = await buildEclipses(profile, true, environment, null, now);
  const yogas = plus.feed?.view === 'yogas' ? plus.feed.yogas : [];
  const personal = profile.timePrecision !== 'unknown';
  const dateOf = (value: string) => calendarDate({ instantUtc: value, timeZone });
  const futureYogas = yogas.map(yoga => ({ ...yoga, date: dateOf(yoga.startUtc) }))
    .filter(yoga => yoga.date > localDate && yoga.date < dateAt(30))
    .sort((a, b) => Date.parse(a.startUtc) - Date.parse(b.startUtc));
  const byDay = new Map<string, Promise<Today['segments']>>();
  byDay.set(localDate, Promise.resolve(today.segments));
  function segmentsFor(date: string) {
    let result = byDay.get(date);
    if (!result) {
      result = getConsumerTodayFacts(profile.id, {
        birthInstantUtc: profile.birthInstantUtc, timePrecision: profile.timePrecision, timeZone, latitude, longitude,
        localDate: date, timingCity: { timeZone, latitude, longitude },
      }).then(facts => facts.today.segments);
      byDay.set(date, result);
    }
    return result;
  }
  let nextHasBoth = false;
  let nextStartDay: (typeof yogas)[number] & { personal: boolean } | null = null;
  const engine = lifeArea ? await getVedicEngine() : undefined;
  const timingCity = { timeZone, latitude, longitude };
  for (const yoga of futureYogas) {
    if (engine) {
      const p = engine.computePanchang({ ...timingCity, instantUtc: resolveBirth(yoga.date, '09:00', timeZone, 'earlier') });
      if (!p.windows || !p.sunriseUtc || !p.sunsetUtc) continue;
      const dawn = engine.computePanchang({ ...timingCity, instantUtc: p.sunriseUtc });
      const dusk = engine.computePanchang({ ...timingCity, instantUtc: p.sunsetUtc });
      const segments = personal ? await segmentsFor(yoga.date) : [];
      const candidate = homeWindows({
        daylight: { startUtc: p.sunriseUtc, endUtc: p.sunsetUtc },
        rahu: p.windows.rahuKaal, durmuhurta: p.durmuhurta, yamaganda: p.windows.yamaganda, gulika: p.windows.gulika,
        vishti: [...dawn.karanas, ...p.karanas, ...dusk.karanas].filter(item => item.name.toLowerCase() === 'vishti'),
        tithis: [dawn.tithi, dawn.nextTithi, p.tithi, p.nextTithi, dusk.tithi],
        segments,
        hora: p.windows.hora.slice(0, 12), choghadiya: p.windows.choghadiya.day,
        hasBirthTime: personal, newStart: true, affinity: () => 0,
        preferredLords: new Set(['jupiter', 'venus', 'mercury', 'moon']),
      }).flatMap(window => {
        if (window.tone === 'Take care' || !overlaps(yoga, window)) return [];
        const startUtc = Date.parse(yoga.startUtc) > Date.parse(window.startUtc) ? yoga.startUtc : window.startUtc;
        const endUtc = Date.parse(yoga.endUtc) < Date.parse(window.endUtc) ? yoga.endUtc : window.endUtc;
        return Date.parse(endUtc) > Date.parse(startUtc) ? [{ startUtc, endUtc }] : [];
      })[0];
      if (!candidate) continue;
      nextStartDay = { ...yoga, ...candidate, personal };
      nextHasBoth = segments.some(row => row.taraDirection === 'support' && row.chandraDirection === 'support' && overlaps(row, candidate));
      break;
    }
    if (personal) {
      const support = (segment: Awaited<ReturnType<typeof segmentsFor>>[number]) =>
        segment.taraDirection === 'support' && overlaps(yoga, segment);
      const starts = await segmentsFor(yoga.date);
      const endDate = dateOf(yoga.endUtc);
      if (!starts.some(support) && (endDate === yoga.date || !(await segmentsFor(endDate)).some(support))) continue;
    }
    nextStartDay = { ...yoga, personal };
    break;
  }
  let nextGoGently: Range | null = null;
  if (today.segments.some(segment => segment.chandraDirection !== null)) {
    const engine = await getVedicEngine();
    const moon = engine.computeGochara({
      timeZone, latitude, longitude, birthInstantUtc: profile.birthInstantUtc,
      timePrecision: profile.timePrecision, movers: ['moon'], scope: 'window',
      atUtc: instantUtc, startUtc: dayStart.toISOString(), endUtc: startOfCivilDay(dateAt(33), timeZone),
    }).admin.rows[0];
    const next = moon.windows.find(window => window.moonHouse === 8 && Date.parse(window.startUtc) > now.getTime());
    if (next) nextGoGently = { startUtc: next.startUtc, endUtc: next.endUtc };
  }
  const festivalRows = festivals.flatMap(result => result.feed?.festivals ?? []);
  const visible = eclipse.feed?.nextVisible;
  return {
    nextStartDay, nextGoGently, nextHasBoth,
    todayFestivals: festivalRows.filter(row => row.date === localDate),
    upcomingFestivals: mergeFestivalEntries(festivalRows.filter(row => row.date > localDate &&
      ['ekadashi', 'utpanna', 'mokshada', 'amavasya', 'vinayaka', 'sankashti', 'sankranti', 'dhanu', 'datta', 'purnima-fast', 'masik-shivaratri'].includes(row.id))),
    todayYogas: yogas.filter(row => row.date === localDate),
    nextVisible: visible ? { kind: visible.kind, maximumUtc: visible.maximumUtc, penumbral: visible.penumbral } : null,
  };
}
