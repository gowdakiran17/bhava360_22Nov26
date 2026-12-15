import { calendarDate, gregorianDay, resolveBirth } from '@bhava360/core';
import { projectVedicTodayWindows } from '@bhava360/engine-vedic';
import { combinedWeekSignals, composePeriod, fromVedicToday, glossaryMeaning, glossaryTerm, reading as kbReading, homeCopySelection, homeSentences, homeStar, label, projectPeriod } from '@bhava360/interpretation';
import { catalogue, solarLabels, festivalNameKeys, type Locale } from '@bhava360/i18n';
import type { PhrasingPort } from '@bhava360/ai';
import type { HomeProfile } from './home';
import { homePhrasing } from './home-phrasing';
import { invalid } from './common';
import { getConsumerTodayFacts, getVedicEngine, getVedicTodayEngine, getVedicWeekEngine } from './runtime';

export async function panchangEngines() {
  const [calendar, today] = await Promise.all([
    getVedicEngine(),
    getVedicTodayEngine(),
  ]);
  return { calendar, today };
}

export function panchangInstant(timeZone: string, environment: string, pin: string | null, now: Date) {
  if (pin === null) return now.toISOString();
  if (environment !== 'test' || !/^\d{4}-\d{2}-\d{2}$/.test(pin)) return invalid();
  try {
    return resolveBirth(pin, '12:00', timeZone);
  } catch {
    return invalid();
  }
}

type CalendarDay = ReturnType<Awaited<ReturnType<typeof getVedicEngine>>['computePanchang']>;

type Range = { startUtc: string; endUtc: string };

export function clearAmritKalam(ranges: Range[], blocks: Range[]) {
  return blocks.reduce((pieces, block) => pieces.flatMap(piece => {
    if (Date.parse(piece.endUtc) <= Date.parse(block.startUtc) ||
      Date.parse(block.endUtc) <= Date.parse(piece.startUtc)) return [piece];
    return [
      ...(Date.parse(piece.startUtc) < Date.parse(block.startUtc) ? [{ ...piece, endUtc: block.startUtc }] : []),
      ...(Date.parse(block.endUtc) < Date.parse(piece.endUtc) ? [{ ...piece, startUtc: block.endUtc }] : []),
    ];
  }), ranges);
}

export function traditionalDayWindows(windows: CalendarDay['windows'], weekday: CalendarDay['civilWeekday']) {
  return windows && {
    abhijit: weekday === 3 ? null : windows.abhijit,
    rahuKaal: windows.rahuKaal,
    yamaganda: windows.yamaganda,
    gulika: windows.gulika,
  };
}


function panchangPart(name: string, locale: Locale) {
  return glossaryTerm(name.toLowerCase().replaceAll(' ', '-'), locale) ?? name;
}

export function panchangYogaName(name: string, locale: Locale) {
  const label = glossaryTerm(name.toLowerCase() + '-calendar-yoga', locale);
  return (locale === 'en' ? label?.replace(/ \(calendar yoga\)$/, '') : label) ?? name;
}

export function projectPanchangDay(p: CalendarDay, locale: Locale) {
  const limb = ({ name, startUtc, endUtc }: { name: string; startUtc: string; endUtc: string }) =>
    ({ name: panchangPart(name, locale), startUtc, endUtc });
  const yoga = { ...limb(p.yoga), name: panchangYogaName(p.yoga.name, locale) };
  const weekday = p.vara === null ? null : new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' })
    .format(new Date(Date.UTC(2026, 0, 4 + p.vara)));
  const masa = p.masa.name;
  const month = masa === 'margashirsha'
    ? catalogue(locale).clothesMargashirsha
    : masa ? panchangPart(masa, locale) : null;
  return {
    nextSunriseUtc: p.nextSunriseUtc,
    sunriseYoga: { ...limb(p.sunriseYoga), name: panchangYogaName(p.sunriseYoga.name, locale) },
    nextYoga: p.nextYoga && { ...limb(p.nextYoga), name: panchangYogaName(p.nextYoga.name, locale) },
    tithi: { ...limb(p.tithi), day: (p.tithi.number - 1) % 15 + 1 },
    nakshatra: limb(p.nakshatra), yoga,
    karanas: p.karanas.map(limb),
    karana: { ...limb(p.karana), half: p.karana.index % 2 === 0 ? 1 : 2 },
    vara: weekday, abhijitExcluded: p.civilWeekday === 3, varaInterval: p.varaInterval,
    nextNakshatra: limb(p.nextNakshatra), nextTithi: limb(p.nextTithi),
    meanings: {
      tithi: glossaryMeaning('tithi', locale),
      nakshatra: glossaryMeaning('nakshatra', locale),
      yoga: glossaryMeaning('panchang-yoga', locale) ?? glossaryMeaning('yoga', locale),
      karana: glossaryMeaning('karana', locale),
      vara: glossaryMeaning('vara', locale),
    },
    tithiNote: kbReading('vedic', 'vedic.panchang.tithi', locale) ?? null,
    masa: month,
    paksha: p.tithi.paksha,
    sunriseUtc: p.sunriseUtc, sunsetUtc: p.sunsetUtc, moonriseUtc: p.moonriseUtc, moonsetUtc: p.moonsetUtc,
  };
}

export async function buildPanchangWithCalendar(
  profile: HomeProfile,
  locale: Locale,
  approvedRules: ReadonlySet<string>,
  enabled: boolean,
  environment: string,
  pin: string | null,
  now = new Date(),
  phrasingPort?: PhrasingPort,
  includeWeek = true,
  date: string | null = null,
) {
  const { timeZone, latitude, longitude } = profile;
  const current = panchangInstant(timeZone, environment, pin, now);
  let instantUtc = current;
  if (date !== null) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return invalid();
    const today = calendarDate({ instantUtc: now.toISOString(), timeZone });
    const bound = (years: number) => {
      const boundary = new Date(today + 'T00:00:00Z');
      const month = boundary.getUTCMonth();
      boundary.setUTCFullYear(boundary.getUTCFullYear() + years);
      if (boundary.getUTCMonth() !== month) boundary.setUTCDate(0);
      return boundary.toISOString().slice(0, 10);
    };
    if (date < bound(-5) || date > bound(5)) return invalid();
    try {
      gregorianDay(date);
      instantUtc = resolveBirth(date, '12:00', timeZone);
    } catch {
      return invalid();
    }
  }
  const localDate = calendarDate({ instantUtc, timeZone });
  const meta = { profileId: profile.id, name: profile.name, city: profile.city, timeZone, instantUtc, localDate };
  if (!enabled) return { response: { ...meta, feed: null }, calendar: null } as const;

  const calendar = await getVedicEngine();
  const timingCity = { latitude, longitude, timeZone };
  const input = {
    ...timingCity,
    timingCity,
    localDate,
    birthInstantUtc: profile.birthInstantUtc,
    timePrecision: profile.timePrecision,
  };
  const p = calendar.computePanchang({ ...timingCity, instantUtc });
  const { today } = await getConsumerTodayFacts(profile.id, input);
  const daily = fromVedicToday(today);
  const week = includeWeek
    ? combinedWeekSignals((await getVedicWeekEngine()).computeFacts(input), timeZone, () => [])
    : null;
  const at = Date.parse(instantUtc);
  const segment = today.segments.find(s => Date.parse(s.startUtc) <= at && at < Date.parse(s.endUtc));
  const approved = new Set(approvedRules);
  if (environment === 'test') {
    for (const signal of [...daily.signals, ...(week?.signals ?? [])])
      if (signal.readingId) approved.add(signal.readingId);
    if (segment?.tara && segment.moonStar === p.nakshatra.number)
      approved.add('vedic.star-readings.lord-' + p.nakshatra.lord);
  }
  function compose(period: 'day' | 'week', source: typeof daily | NonNullable<typeof week>) {
    return projectPeriod(composePeriod({
      period, localDate, timeZone, personId: profile.id, locale, history: [],
      signals: source.signals, tier: source.tier, tones: source.tones,
      approvedReadingIds: approved, homeDayBudget: 3, plainHomeCopy: true,
    }));
  }
  const reading = compose('day', daily);
  const take = homeCopySelection(locale, 'consumer');
  const lines = daily.signals.some(signal => signal.readingId && approved.has(signal.readingId))
    ? reading.bySystem.vedic.flatMap(line => homeSentences(line.text, locale)).map(take)
    .filter((line): line is string => Boolean(line)).slice(0, 2) : [];
  const suits = await homePhrasing(phrasingPort, profile.id, localDate, 'panchang', locale, 'plain-home')(
    'suits', lines, { firstName: profile.name.trim().split(/\s+/)[0], areaLabels: [] },
  );
  const context = segment?.moonStar === p.nakshatra.number
    ? take(homeStar(p.nakshatra.lord, segment.taraDirection, approved, locale, 'consumer'))
    : null;
  const toneNames = ['Supportive', 'Steady', 'Take care'] as const;
  const projectedWindows = projectVedicTodayWindows(today, locale, approved);
  const quietText = reading.avoid.map(w => ({ startUtc: w.startUtc, endUtc: w.endUtc, text: take(w.text) }));
  const quiet = (window: { startUtc: string; endUtc: string }) => ({
    ...window,
    text: projectedWindows.avoidWindows.some(w => w.startUtc === window.startUtc && w.endUtc === window.endUtc)
      ? quietText.find(w => w.startUtc === window.startUtc && w.endUtc === window.endUtc)?.text ?? null : null,
  });
  const traditional = traditionalDayWindows(p.windows, p.civilWeekday);
  const windows = p.windows && traditional && {
    durmuhurta: p.durmuhurta,
    amritKalam: clearAmritKalam([p.amritKalam], [traditional.rahuKaal, ...p.durmuhurta]),
    hora: p.windows.hora,
    previousNight: p.windows.previousNight,
    choghadiya: p.windows.choghadiya,
    brahma: p.windows.brahma,
    abhijit: traditional.abhijit,
    rahu: quiet(traditional.rahuKaal),
    yamaganda: quiet(traditional.yamaganda),
    gulika: quiet(traditional.gulika),
  };
  const response = {
    ...meta,
    feed: {
      ...projectPanchangDay(p, locale),
      ...(p.solarCycle && { solarCalendar: solarLabels(p.solarCycle, locale) }),
      windows,
      festivals: p.festivals.map(({ id, date, startUtc, endUtc }) => ({ id, name: catalogue(locale)[`festivals${festivalNameKeys[id]}`], date, startUtc, endUtc })),
      suits: suits.text || null, aiLine: suits.aiLine,
      tithiGuidance: [...new Set([
        ...[...projectedWindows.good, ...projectedWindows.easy].filter((_, index) =>
          !['travel', 'family-visit'].includes([...today.good, ...today.easy][index])),
        catalogue(locale).homeJourneyCompare,
      ])].slice(-3),
      moonNote: context ?? null,
      hasBirthTime: profile.timePrecision !== 'unknown',
      week: week ? compose('week', week).strip.map(({ date, tone }) => ({
        date, tone: toneNames.find(key => label('tone/' + key, locale) === tone) ?? null,
      })) : [],
    },
  };
  return { response, calendar: p };
}

export async function buildPanchang(...args: Parameters<typeof buildPanchangWithCalendar>) {
  return (await buildPanchangWithCalendar(...args)).response;
}

export type PanchangDTO = Awaited<ReturnType<typeof buildPanchang>>;
