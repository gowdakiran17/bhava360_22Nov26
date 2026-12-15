import { horaryOptions } from './horary';
import { reviewedHomeFestival } from './home-festivals';
import { homeAreaDay, type HomeAreaTrace, type HomeOptions } from './home-life-areas';
import { homeTodayCalendar, overlaps, permitsPersonalTiming, homeDayTone, publicSegments, todayCopy } from './home-today';
import { buildDasha } from './dasha';
import { buildTransits } from './transits';
import { clearAmritKalam, panchangYogaName, traditionalDayWindows } from './panchang';
import { planningDayAnchor } from './planning-calendar';
import { birthEpoch, calendarDate, calendarWindow, localDayBounds, resolveBirth } from '@bhava360/core';
import { catalogue, type HomeArea, type Locale } from '@bhava360/i18n';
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
import { kannadaSourceCopy } from './kannada-source-copy';
import { buildPlanner } from './planner';
import { invalid } from './common';
import { factsCache } from './facts-cache';
import {
  getSwissEphemeris,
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
  birthZone?: string;
  timePrecision: 'known' | 'approximate' | 'unknown';
}
const areaLabels = {
  work: 'Work', business: 'Business', family: 'Family', love: 'Love',
  study: 'Study', money: 'Money', health: 'Health', tough: 'Tough',
} as const satisfies Record<HomeArea, string>;

function familyQuestionNames(family: (HomeProfile & { relation: string })[], date: string) {
  const children = family.filter(person => person.relation === 'child' && person.name.trim());
  const isGrown = (person: HomeProfile) => {
    const birth = calendarDate({ instantUtc: person.birthInstantUtc, timeZone: person.birthZone ?? person.timeZone });
    const years = Number(date.slice(0, 4)) - Number(birth.slice(0, 4));
    return years > 18 || (years === 18 && date.slice(5) >= birth.slice(5));
  };
  return {
    grownChild: children.find(isGrown)?.name,
    child: (children.find(person => !isGrown(person)) ?? children[0])?.name,
  };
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
  homeOptions?: HomeOptions & { family?: (HomeProfile & { relation: string })[]; child?: boolean; trace?: (evidence: HomeAreaTrace) => void },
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
    timePrecision: period === 'today' ? profile.timePrecision : undefined,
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
  const horary = horaryOptions(approvedRules);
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
  const segments = publicSegments(today.segments);
  const availableHours = (p.windows?.hora.slice(0, 12) ?? [])
    .filter(({ lord, startUtc, endUtc }) => {
      const range = { startUtc, endUtc };
      return ['jupiter', 'venus', 'mercury', 'moon'].includes(lord)
        && (kind !== 'day' || permitsPersonalTiming(range, segments))
        && !windows.avoidWindows.some(window => overlaps(range, window));
    })
    .map(({ startUtc, endUtc }) => ({ startUtc, endUtc }));
  const preferred = windows.bestTime;
  const safePreferred = preferred && (kind !== 'day' || permitsPersonalTiming(preferred, segments));
  const best = safePreferred ? preferred : kind === 'day' && preferred
    ? availableHours.reduce<(typeof availableHours)[number] | null>((closest, range) =>
      !closest || Math.abs(Date.parse(range.startUtc) - Date.parse(preferred.startUtc))
        < Math.abs(Date.parse(closest.startUtc) - Date.parse(preferred.startUtc)) ? range : closest, null)
    : null;
  const weekday = localDayBounds(instantUtc, timeZone).weekday;
  const mondayOffset = (weekday + 6) % 7;
  const weekDates = Array.from({ length: 7 }, (_, index) => localDayBounds(instantUtc, timeZone, index - mondayOffset).date);
  const clock = new Date(instantUtc);
  const [homeCalendar, dasha, saturn, sky, weekDays] = kind === 'day'
    ? await Promise.all([
        homeTodayCalendar(profile, today, instantUtc, locale, approved, environment, !!homeOptions),
        profile.timePrecision === 'unknown' ? null : buildDasha(profile, locale, approved, true, environment, null, clock),
        buildTransits(profile, 'sade-sati', locale, approved, true, environment, null, clock, undefined, true),
        buildTransits(profile, 'sky', locale, approved, true, environment, null, clock, undefined, true),
        Promise.all(weekDates.map(async date => ({
          date,
          tone: homeDayTone(date === localDate ? today : (await getConsumerTodayFacts(profile.id, {
            ...natal, timingCity, localDate: date,
          })).today),
        }))),
      ])
    : [null, null, null, null, null] as const;
  const saturnFeed = saturn?.feed?.view === 'sade-sati' ? saturn.feed : null;
  const skyFeed = sky?.feed?.view === 'sky' ? sky.feed : null;
  const jupiter = skyFeed?.jupiterFromMoon ?? null;
  const saturnMove = skyFeed?.movers.find(mover => mover.body === 'saturn')?.next?.startUtc ?? null;
  const { amrit, vishti, starChanges } = kind === 'day' ? (() => {
    const calendarAt = (ms: number) => calendarEngine.computePanchang({ ...timingCity, instantUtc: new Date(ms).toISOString() });
    const begin = Date.parse(dayBounds.startUtc);
    const end = Date.parse(dayBounds.endUtc);
    const samples = [calendarAt(begin)];
    for (let at = Date.parse(samples[0].karana.endUtc) + 1000; at < end;) {
      const sample = calendarAt(at);
      samples.push(sample);
      at = Date.parse(sample.karana.endUtc) + 1000;
    }
    const first = samples[0];
    const changes = [];
    for (let sample = first; Date.parse(sample.nakshatra.endUtc) < end;) {
      const at = sample.nakshatra.endUtc;
      changes.push({ at, name: publicTerm(sample.nextNakshatra.name) });
      sample = calendarAt(Date.parse(at) + 1000);
      samples.push(sample);
    }
    const inDay = (range: { startUtc: string; endUtc: string }) =>
      Date.parse(range.startUtc) < end && Date.parse(range.endUtc) > begin;
    const unique = (ranges: { startUtc: string; endUtc: string }[]) =>
      [...new Map(ranges.filter(inDay).map(range => [range.startUtc, range])).values()];
    return {
      amrit: clearAmritKalam(unique(samples.map(sample => sample.amritKalam)),
        [...(p.windows ? [p.windows.rahuKaal] : []), ...p.durmuhurta]),
      vishti: unique(samples.flatMap(sample => sample.karanas.filter(karana => karana.name.toLowerCase() === 'vishti')
        .map(({ startUtc, endUtc }) => ({ startUtc, endUtc })))),
      starChanges: changes,
    };
  })() : { amrit: [], vishti: [], starChanges: [] };
  const dashaFeed = dasha?.feed && 'finerPeriods' in dasha.feed ? dasha.feed : null;
  const upcomingPratyantar = dashaFeed?.finerPeriods.find(row =>
    Date.parse(row.startUtc) > clock.getTime() &&
    calendarDate({ instantUtc: row.startUtc, timeZone }) <= localDayBounds(instantUtc, timeZone, 7).date);
  const currentPratyantar = dashaFeed?.finerPeriods.find(row =>
    Date.parse(row.startUtc) <= clock.getTime() && clock.getTime() < Date.parse(row.endUtc));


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
  function publicTerm(name: string) {
    return glossaryTerm(name.toLowerCase().replaceAll(' ', '-'), locale) ?? name;
  }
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
  let moonUncertain = false;
  if (kind === 'day' && homeOptions && profile.timePrecision === 'unknown') {
    const port = await getSwissEphemeris();
    const zone = profile.birthZone ?? timeZone;
    const date = calendarDate({ instantUtc: profile.birthInstantUtc, timeZone: zone });
    const moonSignAt = (time: string) => Math.floor(port.longitude(
      birthEpoch(resolveBirth(date, time, zone, 'earlier'), zone, 'known').jdUt, 'moon', 'lahiri',
    ).longitude / 30);
    moonUncertain = moonSignAt('00:00') !== moonSignAt('23:59');
  }
  let businessWeek: { mercuryDay?: string; amavasyaDay?: string } | undefined;
  if (kind === 'day' && homeOptions?.area === 'business' && weekDays) {
    const port = await getSwissEphemeris();
    const dates = weekDays.map(row => ({ ...row, noon: resolveBirth(row.date, '12:00', timeZone) }));
    const direct = dates.every(({ noon }) =>
      port.longitude(birthEpoch(noon, timeZone, 'known').jdUt, 'mercury', 'lahiri').speed > 0);
    const mercury = direct && dates.find(row => row.date >= localDate && row.tone === 'Supportive');
    const amavasya = approvedRules.has('vedic.panchang.amavasya') && dates.find(({ noon }) => {
      const day = calendarEngine.computePanchang({ ...timingCity, instantUtc: noon });
      return day.tithi.number === 30;
    });
    businessWeek = { mercuryDay: mercury ? mercury.noon : undefined, amavasyaDay: amavasya ? amavasya.noon : undefined };
  }
  const c = catalogue(locale);
  const family = kind === 'day' && homeOptions?.area === 'family' ? await Promise.all((homeOptions.family ?? []).map(async person => {
    const { dayTone: tone } = await planningDayAnchor(person, calendarDate({ instantUtc, timeZone: person.timeZone }));
    const note = tone === 'Supportive' ? c.homeV14FamilyNoteSupportive : tone === 'Steady' ? c.homeV14FamilyNoteSteady
      : tone === 'Take care' ? c.homeV14FamilyNoteCare : c.homeV14FamilyNoteGeneral;
    return { id: person.id, name: person.name, relation: person.relation, tone, note };
  })) : undefined;
  const eveningStar = kind === 'day' && homeOptions?.area === 'family' && p.sunsetUtc
    ? calendarEngine.computePanchang({ ...timingCity, instantUtc: p.sunsetUtc }).nakshatra : undefined;
  const lifeArea = kind === 'day' && homeOptions ? homeAreaDay({
    options: homeOptions, day: p, today, vishti, next: homeCalendar?.nextStartDay ?? null, locale,
    instantUtc, timeZone, hasBirthTime: profile.timePrecision !== 'unknown', sadeSati: !moonUncertain && !!saturnFeed?.phase,
    moonUncertain,
    child: homeOptions.child === true,
    trace: homeOptions.trace,
    familyNames: familyQuestionNames(homeOptions.family ?? [], localDate),
    familyTones: family,
    eveningStar,
    nextHasBoth: homeCalendar?.nextHasBoth,
    mainLord: active.find(period => period.level === 'maha')?.lord,
    saturnPhase: moonUncertain ? null : saturnFeed?.phase,
    jupiterSupport: !moonUncertain && jupiter?.direction === 'support',
    jupiterUntil: jupiter?.until ?? undefined,
    businessWeek,
    weekDays,
    festivals: [...(homeCalendar?.todayFestivals ?? []), ...(homeCalendar?.upcomingFestivals ?? [])],
  }) : undefined;
  const area = lifeArea?.area;
  const areaPhrase = area && rephrase('area-day:' + area, [c[`homeV14Ai${areaLabels[area]}`]], {
    areaLabels: [c[`homeV14Chip${areaLabels[area]}`]],
    tone: lifeArea?.tone,
  });
  const [areas, phrased, phrasedArea] = await Promise.all([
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
    rephrase('reading', kind === 'month' ? paragraph.map(line => kannadaSourceCopy(line, locale)) : paragraph, {
      firstName,
      areaLabels: [],
      tone: kind === 'day' ? (await planningDayAnchor(profile, localDate)).dayTone : periodTone,
    }),
    areaPhrase,
  ]);
  const festival = lifeArea && environment === 'test' ? reviewedHomeFestival(p, calendarEngine, profile, homeCalendar?.todayFestivals ?? [], approvedRules, locale) : undefined;
  return {
    ...meta,
    feed: {
      headline,
      ...(kind === 'day' && {
        today: { segments: moonUncertain ? segments.map(s => ({
          ...s, chandraDirection: null, chandrashtama: false,
        })) : segments },
        ...(lifeArea && { lifeArea: { ...lifeArea, aiLine: phrasedArea?.aiLine ?? null, family, festival } }),
        verdict: todayCopy(locale, 'verdict-' + (periodTone ?? 'Steady'))?.replace('{name}', firstName),
        ...(horary && { horary }),
        askSuggestions: ['start', 'period', 'saturn'].map(key => todayCopy(locale,
          'ask-' + (profile.timePrecision === 'unknown' && key === 'period' ? 'birth-time' : key))).filter((line): line is string => !!line),
        weekDays,
        nextStartDay: homeCalendar?.nextStartDay ?? null,
        nextGoGently: moonUncertain ? null : homeCalendar?.nextGoGently ?? null,
        todayFestivals: homeCalendar?.todayFestivals ?? [],
        upcomingFestivals: homeCalendar?.upcomingFestivals ?? [],
        todayYogas: homeCalendar?.todayYogas ?? [],
        nextVisible: homeCalendar?.nextVisible ?? null,
        saturn: !moonUncertain && saturnFeed ? {
          phase: saturnFeed.phase, phases: saturnFeed.phases, cycle: saturnFeed.cycle,
          upcomingReturn: saturnFeed.upcomingReturn, nextMove: saturnMove, phaseReading: saturnFeed.phaseReading.text,
          available: saturnFeed.phaseAvailable,
        } : null,
        jupiter: !moonUncertain && jupiter && today.segments.some(s => s.chandraDirection !== null) ? jupiter : null,
        dasha: dashaFeed && {
          main: dashaFeed.main, sub: dashaFeed.sub, overview: dashaFeed.overview.text, subReading: dashaFeed.subReading.text,
          thisWeek: upcomingPratyantar && { from: currentPratyantar?.lord ?? null, ...upcomingPratyantar },
        },
      }),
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
        traditional: traditionalDayWindows(p.windows, p.civilWeekday),
        good: lifeArea
          ? profile.timePrecision === 'unknown' ? [] : lifeArea.windows
            .filter(window => window.tone === 'Supportive' && (!lifeArea.best || !overlaps(window, lifeArea.best)))
            .map(({ startUtc, endUtc }) => ({ startUtc, endUtc }))
          : availableHours.filter(window => !best || !overlaps(window, best)),
        best: lifeArea ? lifeArea.best && { ...lifeArea.best, kind: 'area' as const, text: undefined } : best && {
          ...best,
          kind: safePreferred ? bestKind : 'hora',
          text:
            take(
              [safePreferred && dayReading.bestTime?.text, dayFocus].filter(Boolean).join(' '),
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
        ...(kind === 'day' && {
          amrit, starChanges,
          durmuhurta: p.durmuhurta,
          vishti,
        }),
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
        tithi: { name: publicTerm(p.tithi.name), until: p.tithi.endUtc, paksha: p.tithi.paksha, number: p.tithi.number },
        nextTithi: { name: publicTerm(p.nextTithi.name), until: p.nextTithi.endUtc, paksha: p.nextTithi.paksha, number: p.nextTithi.number },
        nakshatra: {
          name: publicTerm(p.nakshatra.name),
          from: p.nakshatra.startUtc,
          ...(kind === 'day' && {
            until: p.nakshatra.endUtc,
            next: publicTerm(p.nextNakshatra.name),
            // The catalogue has no approved per-star rules for these lines yet.
            mayFavour: null,
            goEasy: null,
          }),
        },
        yoga: { name: panchangYogaName(p.yoga.name, locale), from: p.yoga.startUtc, ...(kind === 'day' && { until: p.yoga.endUtc }) },
        ...(kind === 'day' && { karana: { name: publicTerm(p.karana.name), until: p.karana.endUtc } }),
        abhijitExcluded: p.civilWeekday === 3,
        nextSunriseUtc: p.nextSunriseUtc,
        sunriseYoga: { name: panchangYogaName(p.sunriseYoga.name, locale), until: p.sunriseYoga.endUtc },
        nextYoga: p.nextYoga && { name: panchangYogaName(p.nextYoga.name, locale), until: p.nextYoga.endUtc },
        rise: p.sunriseUtc,
        set: p.sunsetUtc,
      },
    },
  };
}
export type HomeDTO = Awaited<ReturnType<typeof buildHome>>;
