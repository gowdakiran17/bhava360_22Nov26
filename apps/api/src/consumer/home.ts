import { panchangYogaName, traditionalDayWindows } from './panchang';
import { planningDayAnchor } from './planning-calendar';
import { calendarDate, calendarWindow, localDayBounds, resolveBirth } from '@bhava360/core';
import type { Locale } from '@bhava360/i18n';
import {
  projectVedicTodayWindows,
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
  message,
  glossaryTerm,
  fromVedicNatalReadings,
  homeContent,
  homeStar,
  homeSignals,
  homeSentences,
  homePublicSentences,
  homeCopySelection,
} from '@bhava360/interpretation';
import type { PhrasingPort } from '@bhava360/ai';
import { homePhrasing } from './home-phrasing';
import { buildPlanner } from './planner';
import { invalid } from './common';
import { factsCache } from './facts-cache';
import {
  getVedicEngine,
  getVedicNatalReadingEngine,
  getConsumerTodayFacts,
  getVedicTransitAreaEngine,
  getVedicDashaWindowEngine,
  getVedicWeekEngine,
  getVedicMonthEngine,
} from './runtime';

const weekFacts = factsCache<ReturnType<typeof combinedWeekSignals>>(64);
const monthFacts = factsCache<ReturnType<typeof fromVedicMonth>>(64);
const transitFacts = factsCache<ReturnType<Awaited<ReturnType<typeof getVedicTransitAreaEngine>>['computeFacts']>>(128);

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
export async function buildHome(
  profile: HomeProfile,
  period: 'today' | 'week' | 'month',
  locale: Locale,
  approvedRules: ReadonlySet<string>,
  enabled: boolean,
  environment: string,
  pin: string | null,
  now = new Date(),
  phrasingPort?: PhrasingPort,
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
  const civil = kind === 'week' ? localDayBounds(instantUtc, timeZone) : null;
  const periodDate = civil?.weekday === 0 ? localDayBounds(instantUtc, timeZone, 1).date : localDate;
  const bounds = calendarWindow(periodDate, kind, timeZone);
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
  const [calendarEngine, matcher, areaEngine, dashaEngine] =
    await Promise.all([
      getVedicEngine(),
      getVedicNatalReadingEngine(),
      getVedicTransitAreaEngine(),
      getVedicDashaWindowEngine(),
    ]);
  const timingCity = { latitude, longitude, timeZone };
  const natal = {
    ...timingCity,
    birthInstantUtc: profile.birthInstantUtc,
    timePrecision: profile.timePrecision,
  };
  const input = { ...natal, localDate, timingCity };
  const profileKey = [profile.id, natal];
  const { today, bestKind } = await getConsumerTodayFacts(profile.id, input);
  const daily = fromVedicToday(today);
  const periodKey = [...profileKey, bounds.localStart];
  const slice =
    kind === 'day'
      ? daily
      : kind === 'week'
        ? await weekFacts(periodKey, async () => combinedWeekSignals(
            (await getVedicWeekEngine()).computeFacts({ ...input, localDate: periodDate }),
            timeZone,
            () => [],
          ))
        : await monthFacts(periodKey, async () =>
            fromVedicMonth((await getVedicMonthEngine()).computeFacts(input)),
          );
  function areasFor(window: typeof bounds) {
    return transitFacts([...profileKey, window.startUtc, window.endUtc], () =>
      areaEngine.computeFacts({
        ...natal,
        windowStartUtc: window.startUtc,
        windowEndUtc: window.endUtc,
        areas: ['career', 'money', 'love-marriage'],
      }),
    );
  }
  const [areaFacts, planner] = await Promise.all([
    areasFor(bounds),
    kind === 'week' ? null : buildPlanner(
      profile, locale, approvedRules, enabled, environment, null,
      new Date(resolveBirth(localDate.slice(0, 7) + '-01', '12:00', timeZone)),
    ),
  ]);
  const month = planner?.feed;
  const upcoming = month?.days.flatMap(({ date, tone }) => date > localDate && tone ? [{ date, tone }] : []).slice(0, 3) ?? [];
  const events = [
    ...(month?.moonDays.map(({ date, phase }) => ({ date, event: phase })) ?? []),
    ...(month?.sunChanges.map(date => ({ date, event: 'solar' as const })) ?? []),
  ];
  const areaSignals = fromVedicTransitAreas(areaFacts).signals;
  // A one-instant query identifies the active chapter. Retain natural boundaries at the engine's permitted precision.
  const stable = new Set<string>();
  const life = dashaEngine.computeFacts(
    {
      ...natal,
      viewerTimeZone: timeZone,
      windowStartUtc: instantUtc,
      windowEndUtc: new Date(Date.parse(instantUtc) + 1).toISOString(),
    },
    (p) => stable.add(p.level + '/' + p.lord),
    false,
  );
  const active = life.periods.filter(
    (p) => p.level !== 'pratyantar' && stable.has(p.level + '/' + p.lord),
  );
  const matches = matcher.computeFacts(natal, active);
  const natalSignals = fromVedicNatalReadings(
    matches,
    bounds,
    life.tier,
  ).signals;
  const dashaSignals = fromVedicDashaWindow({
    ...life,
    periods: active,
  }).signals;
  const p = calendarEngine.computePanchang({ ...timingCity, instantUtc });
  const segment = today.segments.find(
    (s) =>
      Date.parse(s.startUtc) <= Date.parse(instantUtc) &&
      Date.parse(instantUtc) < Date.parse(s.endUtc),
  );
  const starId = 'vedic.star-readings.lord-' + p.nakshatra.lord;
  const dayBounds = calendarWindow(localDate, 'day', timeZone);
  const dayAreas = kind === 'day' ? areaFacts : await areasFor(dayBounds);
  const approved = new Set(approvedRules);
  if (environment === 'test') {
    if (segment?.tara && segment.moonStar === p.nakshatra.number)
      approved.add(starId);
    for (const signal of [
      ...slice.signals,
      ...daily.signals,
      ...areaSignals,
      ...dashaSignals,
      ...natalSignals,
      ...fromVedicTransitAreas(dayAreas).signals,
    ])
      if (signal.readingId) approved.add(signal.readingId);
  }
  function compose(s: typeof slice, p: typeof kind, extra = areaSignals) {
    return composePeriod({
      period: p,
      localDate,
      timeZone,
      personId: profile.id,
      locale,
      history: [],
      signals: homeSignals(s.signals, [
        ...extra,
        ...dashaSignals,
        ...natalSignals,
      ]),
      homeDayBudget: 3,
      compactMonthHeadline: true,
      plainHomeCopy: true,
      tier: s.tier,
      tones: s.tones,
      approvedReadingIds: approved,
    });
  }
  const composed = compose(slice, kind);
  const projected = projectPeriod(composed);
  const dayReading =
    kind === 'day'
      ? projected
      : projectPeriod(
          compose(daily, 'day', fromVedicTransitAreas(dayAreas).signals),
        );
  const windows = projectVedicTodayWindows(today, locale, approved);

  const chapter = projectVedicDashaWindow(
    // Home already displays the structured dates in the chapter axis and Until chip.
    {
      ...life,
      periods: active.map((p) => ({ ...p, startUtc: null, endUtc: null })),
    },
    locale,
    approved,
  );
  const take = homeCopySelection(locale, 'consumer');
  const headline =
    take(homePublicSentences(projected.headline.text, locale)[0]) ?? '';
  const baseLines = projected.bySystem.vedic.flatMap((l) =>
    homePublicSentences(l.text, locale),
  );
  const dailyLine = take(baseLines[0]);
  // Use the Moon fallback only when this very area supplied the public headline.
  const moonHeadlineArea = composed.admin.evidence.headline.sources
    .filter(
      (s) => s.factor === 'chandra' && s.readingId && approved.has(s.readingId),
    )
    .flatMap((s) => s.lifeAreas)
    .find((area) => {
      const name = label('life-areas/catalog.yaml#' + area, locale);
      return name && projected.headline.text.includes(name);
    });
  const content = homeContent(
    areaFacts,
    matches,
    approved,
    locale,
    'consumer',
    moonHeadlineArea,
    take,
    kind === 'day',
  );
  const publicTerm = (name: string) =>
    glossaryTerm(name.toLowerCase().replaceAll(' ', '-'), locale) ?? name;
  const focus = [
    ...new Set(active.flatMap((p) => life.focus[p.lord]?.areas ?? [])),
  ].flatMap((key) => label('life-areas/catalog.yaml#' + key, locale) ?? []);
  const periods = active.map((p) => ({
    level: p.level,
    label: message(
      'modules/home/composer.yaml#messages/' +
        (p.level === 'antar' ? 'home-current-period-plain' : 'home-longer-period-plain'),
      locale,
    ),
    start: typeof p.startUtc === 'string' ? p.startUtc : null,
    end: typeof p.endUtc === 'string' ? p.endUtc : null,
  }));
  const dayFocus =
    kind === 'day'
      ? content.bestFocus
      : homeContent(dayAreas, matches, approved, locale, 'consumer').bestFocus;
  const rephrase = homePhrasing(
    phrasingPort,
    profile.id,
    localDate,
    kind,
    locale,
    'plain-home',
  );
  const firstName = profile.name.trim().split(/\s+/)[0];
  const strip = await Promise.all(projected.strip.map(async ({ date }) => ({
    date,
    tone: (await planningDayAnchor(profile, date)).dayTone,
  })));
  const paragraph = [dailyLine, content.spare].filter(
    (s): s is string => !!s,
  );
  if (paragraph.length < 2) {
    const extra = baseLines
      .slice(1)
      .map((s) => s.trim())
      .find((s) => !paragraph.includes(s));
    const fresh = take(extra);
    if (fresh) paragraph.push(fresh);
  }
  if (!paragraph.length) {
    const fallback = take(projected.highlights[0]?.text);
    if (fallback) paragraph.push(fallback);
  }
  const themes = [...chapter.user_text, ...content.antarThemes]
    .map(take)
    .filter((s): s is string => !!s)
    .slice(0, 3);
  const bestDaysLine = take(projected.bestDaysLine?.text) ?? undefined;
  const gentle = projected.goGentlyDay;
  const goGentlyDay = gentle && { ...gentle, text: take(gentle.text) ?? '' };
  const highlights = projected.highlights.flatMap(({ date, text }) => {
    const fresh = take(text);
    return fresh ? [{ date, text: fresh }] : [];
  });
  const periodTone = (['Supportive', 'Steady', 'Take care'] as const).find(
    (t) => label('tone/' + t, locale) === projected.tone,
  );
  const [areas, phrased] = await Promise.all([
    Promise.all(
      content.areas.map(async (a) => {
        const area = label('life-areas/catalog.yaml#' + a.area, locale);
        const result = await rephrase(
          a.area,
          homeSentences(a.text ?? '', locale),
          { firstName, areaLabels: area ? [area] : [], tone: a.tone },
        );
        return { ...a, text: result.text || null, aiLine: result.aiLine };
      }),
    ),
    rephrase('reading', paragraph, {
      firstName,
      areaLabels: [],
      tone: kind === 'day' ? (await planningDayAnchor(profile, localDate)).dayTone : periodTone,
    }),
  ]);
  return {
    ...meta,
    feed: {
      headline,
      why: content.why,
      reading: phrased.text || null,
      aiLine: phrased.aiLine,
      areas,
      strip,
      highlights,
      bestDays: projected.bestDays,
      bestDaysLine,
      goGentlyDay,
      detail: baseLines.flatMap(line => {
        const fresh = take(line);
        return fresh ? [fresh] : [];
      }).slice(0, 4),
      ahead: upcoming.map(({ date, tone }) => ({ date, tone, text: highlights.find(item => item.date === date)?.text ?? '' })),
      month: month ? { days: month.days, events } : null,
      times: {
        traditional: traditionalDayWindows(p.windows),
        good: (p.windows?.hora.slice(0, 12) ?? [])
          .filter(({ lord, startUtc, endUtc }) =>
            ['jupiter', 'venus', 'mercury', 'moon'].includes(lord) &&
            ![...windows.avoidWindows, ...(windows.bestTime ? [windows.bestTime] : [])].some(window =>
              Date.parse(startUtc) < Date.parse(window.endUtc) && Date.parse(window.startUtc) < Date.parse(endUtc)))
          .map(({ startUtc, endUtc }) => ({ startUtc, endUtc })),
        best: windows.bestTime && {
          ...windows.bestTime,
          kind: bestKind,
          text:
            take(
              [dayReading.bestTime?.text, dayFocus].filter(Boolean).join(' '),
            ) || undefined,
        },
        avoid: windows.avoidWindows.map((w) => ({
          ...w,
          text:
            take(
              dayReading.avoid.find(
                (a) => Date.parse(a.startUtc) === Date.parse(w.startUtc),
              )?.text,
            ) ?? undefined,
        })),
        noWindow: take(windows.noWindow),
      },
      life: periods.length
        ? { periods, user_text: themes, areas: focus }
        : null,
      addBirthTime: take(projected.addBirthTime?.text) ?? undefined,
      panchang: {
        context:
          segment?.moonStar === p.nakshatra.number
            ? take(
                homeStar(
                  p.nakshatra.lord,
                  segment.taraDirection,
                  approved,
                  locale,
                  'consumer',
                ),
              )
            : null,
        tithi: { name: publicTerm(p.tithi.name), until: p.tithi.endUtc },
        nextTithi: { name: publicTerm(p.nextTithi.name), until: p.nextTithi.endUtc },
        nakshatra: {
          name: publicTerm(p.nakshatra.name),
          from: p.nakshatra.startUtc,
        },
        yoga: { name: panchangYogaName(p.yoga.name, locale), from: p.yoga.startUtc },
        rise: p.sunriseUtc,
        set: p.sunsetUtc,
      },
    },
  };
}
export type HomeDTO = Awaited<ReturnType<typeof buildHome>>;
