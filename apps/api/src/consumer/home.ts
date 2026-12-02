import { calendarDate, calendarWindow, resolveBirth } from '@bhava360/core';
import type { Locale } from '@bhava360/i18n';
import { createSwissEphemeris } from '@bhava360/ephemeris-swiss';
import {
  createVedicEngine,
  createVedicTodayEngine,
  createVedicWeekEngine,
  createVedicMonthEngine,
  createVedicTransitAreaEngine,
  createVedicDashaWindowEngine,
  projectVedicTodayWindows,
  projectVedicTransitAreas,
  projectVedicDashaWindow,
} from '@bhava360/engine-vedic';
import {
  composePeriod,
  projectPeriod,
  combinedWeekSignals,
  fromVedicMonth,
  fromVedicToday,
  fromVedicDashaWindow,
  fromVedicTransitAreas,
  label,
  glossaryTerm,
  type SystemTone,
} from '@bhava360/interpretation';
import { invalid } from './common';

export interface HomeProfile {
  id: string;
  name: string;
  city: string;
  latitude: number;
  longitude: number;
  timeZone: string;
  birthInstantUtc: string;
  timePrecision: 'known' | 'approximate' | 'unknown';
}
async function engines() {
  const port = await createSwissEphemeris();
  return {
    natal: createVedicEngine(port),
    today: createVedicTodayEngine(port),
    week: createVedicWeekEngine(port),
    month: createVedicMonthEngine(port),
    areas: createVedicTransitAreaEngine(port),
    life: createVedicDashaWindowEngine(port),
  };
}
let runtime: ReturnType<typeof engines> | undefined;
export async function buildHome(
  profile: HomeProfile,
  period: 'today' | 'week' | 'month',
  locale: Locale,
  approvedRules: ReadonlySet<string>,
  enabled: boolean,
  environment: string,
  pin: string | null,
  now = new Date(),
) {
  const { timeZone, latitude, longitude } = profile;
  const kind = period === 'today' ? 'day' : period;
  let instantUtc = now.toISOString();
  if (pin !== null) {
    if (environment !== 'test' || !/^\d{4}-\d{2}-\d{2}$/.test(pin))
      return invalid();
    try {
      instantUtc = resolveBirth(pin, '12:00', timeZone);
    } catch {
      return invalid();
    }
  }
  const localDate = calendarDate({ instantUtc, timeZone });
  const bounds = calendarWindow(localDate, kind, timeZone);
  const meta = {
    profileId: profile.id,
    name: profile.name,
    city: profile.city,
    timeZone,
    instantUtc,
    localDate,
    period,
    start: bounds.localStart,
    end: bounds.localEnd,
  };
  if (!enabled) return { ...meta, feed: null };
  const e = await (runtime ??= engines().catch((error) => {
    runtime = undefined;
    throw error;
  }));
  const timingCity = { latitude, longitude, timeZone };
  const natal = {
    ...timingCity,
    birthInstantUtc: profile.birthInstantUtc,
    timePrecision: profile.timePrecision,
  };
  const input = { ...natal, localDate, timingCity };
  let bestKind = 'best';
  const today = e.today.computeFacts(input, (kind) => {
    bestKind = kind;
  });
  const daily = fromVedicToday(today);
  const slice =
    kind === 'day'
      ? daily
      : kind === 'week'
        ? combinedWeekSignals(e.week.computeFacts(input), timeZone, () => [])
        : fromVedicMonth(e.month.computeFacts(input));
  const areaFacts = e.areas.computeFacts({
    ...natal,
    windowStartUtc: bounds.startUtc,
    windowEndUtc: bounds.endUtc,
    areas: ['career', 'money', 'love-marriage'],
  });
  const areaSignals = fromVedicTransitAreas(areaFacts).signals;
  // A one-instant query identifies the active chapter. Retain natural boundaries at the engine's permitted precision.
  const stable = new Set<string>();
  const life = e.life.computeFacts(
    {
      ...natal,
      viewerTimeZone: timeZone,
      windowStartUtc: instantUtc,
      windowEndUtc: new Date(Date.parse(instantUtc) + 1).toISOString(),
    },
    (p) => stable.add(p.level + '/' + p.lord),
    false,
  );
  const approved = new Set(approvedRules);
  if (environment === 'test') {
    for (const signal of [
      ...slice.signals,
      ...daily.signals,
      ...areaSignals,
      ...fromVedicDashaWindow(life).signals,
    ])
      if (signal.readingId) approved.add(signal.readingId);
  }
  function compose(s: typeof slice, p: typeof kind) {
    return projectPeriod(
      composePeriod({
        period: p,
        localDate,
        timeZone,
        personId: profile.id,
        locale,
        history: [],
        signals: s.signals,
        tier: s.tier,
        tones: s.tones,
        approvedReadingIds: approved,
      }),
    );
  }
  const projected = compose(slice, kind);
  const dayReading = kind === 'day' ? projected : compose(daily, 'day');
  const windows = projectVedicTodayWindows(today, locale, approved);
  const p = e.natal.computePanchang({ ...timingCity, instantUtc });
  const active = life.periods.filter(
    (p) => p.level !== 'pratyantar' && stable.has(p.level + '/' + p.lord),
  );
  const chapter = projectVedicDashaWindow(
    // Home already displays the structured dates in the chapter axis and Until chip.
    {
      ...life,
      periods: active.map((p) => ({ ...p, startUtc: null, endUtc: null })),
    },
    locale,
    approved,
  );
  const seen = new Set<string>();
  const sentences = new Intl.Segmenter(locale, { granularity: 'sentence' });
  const themes = chapter.user_text
    .map((line) => {
      const unique: string[] = [];
      for (const { segment } of sentences.segment(line)) {
        const text = segment.trim();
        if (text && !seen.has(text)) {
          seen.add(text);
          unique.push(text);
        }
      }
      return unique.join(' ');
    })
    .filter(Boolean);
  const publicTerm = (name: string) =>
    glossaryTerm(name.toLowerCase().replaceAll(' ', '-'), locale) ?? name;
  const focus = [
    ...new Set(active.flatMap((p) => life.focus[p.lord]?.areas ?? [])),
  ].flatMap((key) => label('life-areas/catalog.yaml#' + key, locale) ?? []);
  const periods = active.map((p) => ({
    level: p.level,
    lord:
      label(
        'modules/home/composer.yaml#planet-forms/' + p.lord + '/nominative',
        locale,
      ) ?? publicTerm(p.lord),
    start: typeof p.startUtc === 'string' ? p.startUtc : null,
    end: typeof p.endUtc === 'string' ? p.endUtc : null,
  }));
  const areas = projectVedicTransitAreas(areaFacts, locale, approved).map(
    (a) => {
      const directions = [...areaSignals, ...slice.signals]
        .filter((s) => s.lifeAreas.includes(a.area))
        .map((s) => s.direction);
      const support = directions.includes('support'),
        caution = directions.includes('caution');
      const tone: SystemTone | null = !directions.length
        ? null
        : support === caution
          ? 'Steady'
          : support
            ? 'Supportive'
            : 'Take care';
      return { area: a.area, text: a.user_text.at(0) ?? null, tone };
    },
  );
  const strip = projected.strip.map(({ date, tone }) => ({
    date,
    tone:
      (['Supportive', 'Steady', 'Take care'] as const).find(
        (t) => label('tone/' + t, locale) === tone,
      ) ?? null,
  }));
  const highlights = projected.highlights.map(({ date, text }) => ({
    date,
    text,
  }));
  const reading =
    projected.bySystem.vedic.map((line) => line.text).join(' ') ||
    highlights.find((line) => line.text !== projected.headline.text)?.text ||
    null;
  return {
    ...meta,
    feed: {
      headline: projected.headline.text,
      reading,
      areas,
      strip,
      highlights,
      bestDays: projected.bestDays,
      bestDaysLine: projected.bestDaysLine?.text,
      goGentlyDay: projected.goGentlyDay,
      ahead: highlights.filter((h) => h.date > localDate).slice(0, 3),
      times: {
        best: windows.bestTime && {
          ...windows.bestTime,
          kind: bestKind,
          text: dayReading.bestTime?.text,
        },
        avoid: windows.avoidWindows.map((w, i) => ({
          ...w,
          kind: today.avoidWindows[i].kind,
          text: dayReading.avoid.find(
            (a) => Date.parse(a.startUtc) === Date.parse(w.startUtc),
          )?.text,
        })),
        noWindow: windows.noWindow,
      },
      life: periods.length
        ? { periods, user_text: themes, areas: focus }
        : null,
      addBirthTime: projected.addBirthTime?.text,
      panchang: {
        tithi: { name: publicTerm(p.tithi.name), until: p.tithi.endUtc },
        nakshatra: {
          name: publicTerm(p.nakshatra.name),
          from: p.nakshatra.startUtc,
        },
        yoga: { name: publicTerm(p.yoga.name), from: p.yoga.startUtc },
        rise: p.sunriseUtc,
        set: p.sunsetUtc,
      },
    },
  };
}
export type HomeDTO = Awaited<ReturnType<typeof buildHome>>;
