import type { PhrasingPort } from '@bhava360/ai';
import { calendarDate, calendarWindow, resolveBirth } from '@bhava360/core';
import { createSwissEphemeris } from '@bhava360/ephemeris-swiss';
import {
  createVedicDashaWindowEngine,
  createVedicEngine,
  createVedicMonthEngine,
  createVedicTodayEngine,
  projectMuhurta,
  projectVedicTodayWindows,
} from '@bhava360/engine-vedic';
import { catalogue, type Locale } from '@bhava360/i18n';
import {
  fromVedicDashaWindow, fromVedicMonth, fromVedicToday, glossaryTerm,
  homeCopySelection, homeSentences, label, message, phrase, reading, type Signal,
} from '@bhava360/interpretation';
import { askDate, askIntent } from './ask-question';
import { invalid } from './common';
import type { HomeProfile } from './home';

type Range = { startUtc: string; endUtc: string };
type AskWindow = Range & { label: string };
type Answer = {
  title: string;
  text: string | null;
  aiLine: string | null;
  windows: AskWindow[];
  quiet: Range | null;
  sunriseUtc: string | null;
  sunsetUtc: string | null;
  purchaseNote: boolean;
  grounded: boolean;
};

async function engines() {
  const port = await createSwissEphemeris();
  return {
    calendar: createVedicEngine(port),
    today: createVedicTodayEngine(port),
    month: createVedicMonthEngine(port),
    life: createVedicDashaWindowEngine(port),
  };
}
let runtime: ReturnType<typeof engines> | undefined;

export function askInstant(pin: string | null, environment: string, timeZone: string, now: Date) {
  if (pin === null) return now.toISOString();
  if (environment !== 'test' || !/^\d{4}-\d{2}-\d{2}$/.test(pin)) return invalid();
  try {
    return resolveBirth(pin, '12:00', timeZone);
  } catch {
    return invalid();
  }
}

const modal = { en: /\b(?:may|can)\b/i, kn: /ಬಹುದು|ಬಹುದೆ|ಬಹುದಿ/, hi: /सक|संभव/ };
const restricted = /[%％$₹✦<>]|\b(?:scores?|percent\w*|points?|will|must|doom\w*|death|fatal|danger\w*|fear\w*|guarantee\w*|gems?|crystals?|remed(?:y|ies)|lucky|confidence|best months|house\s+\d+|rule\s*id|api[ _-]*key|secret|password|bearer|sk[-_][\w-]+)\b|\b[A-Z_]{3,}_(?:KEY|TOKEN|SECRET)\b|\b\w+\.\w+\.[\w-]+\b|प्रतिशत|अंक|गारंटी|रत्न|भय|खतरा|ಶೇಕಡಾ|ಅಂಕ|ಭಯ|ಅಪಾಯ|ರತ್ನ/iu;
const safeProse = (line: string, locale: Locale) =>
  modal[locale].test(line) && !restricted.test(line) && !/[{}]/.test(line);

export async function buildAsk(
  profile: HomeProfile,
  question: string,
  locale: Locale,
  approvedRules: ReadonlySet<string>,
  enabled: boolean,
  environment: string,
  pin: string | null,
  now = new Date(),
  phrasingPort?: PhrasingPort,
  earlierQuestions: readonly string[] = [],
) {
  const { timeZone, latitude, longitude } = profile;
  const instantUtc = askInstant(pin, environment, timeZone, now);
  const localDate = calendarDate({ instantUtc, timeZone });
  const intent = askIntent(question, locale);
  const meta = { profileId: profile.id, timeZone, instantUtc, localDate, timingDate: null as string | null };
  const reply: Answer = {
    title: catalogue(locale).askForYou, text: null, aiLine: null, windows: [],
    quiet: null, sunriseUtc: null, sunsetUtc: null, purchaseNote: false, grounded: false,
  };
  if (!enabled) return { ...meta, feed: null };
  if (intent.boundary) {
    return {
      ...meta,
      feed: { ...reply, text: message('shared/boundaries/responses.yaml#messages/' + intent.boundary, locale) },
    };
  }
  const copy = catalogue(locale);
  const focusedArea = intent.area && label('life-areas/catalog.yaml#' + intent.area, locale);
  reply.title = intent.timing ? copy.askTiming : focusedArea || copy.askForYou;
  const requestedDate = askDate(question, locale, localDate, timeZone);
  if (requestedDate === null) return { ...meta, feed: reply };
  const earlier = intent.timing
    ? earlierQuestions.find(previous => !askIntent(previous, locale).boundary && askDate(previous, locale, localDate, timeZone))
    : undefined;
  const timingDate = requestedDate ?? (earlier && askDate(earlier, locale, localDate, timeZone)) ?? localDate;
  const activity = intent.activity ?? (earlier && askIntent(earlier, locale).activity);
  const timing = Boolean(intent.timing || requestedDate);
  const day = calendarWindow(timingDate, 'day', timeZone);
  const reference = timingDate === localDate ? instantUtc : resolveBirth(timingDate, '12:00', timeZone);
  const timingCity = { latitude, longitude, timeZone };
  const natal = { ...timingCity, birthInstantUtc: profile.birthInstantUtc, timePrecision: profile.timePrecision };
  const input = { ...natal, timingCity, localDate: timingDate };
  const e = await (runtime ??= engines().catch(error => {
    runtime = undefined;
    throw error;
  }));
  const today = e.today.computeFacts(input);
  const daily = fromVedicToday(today);
  const month = intent.month || intent.area && !timing
    ? fromVedicMonth(e.month.computeFacts(input))
    : undefined;
  const stable = new Set<string>();
  const life = e.life.computeFacts({
    ...natal,
    viewerTimeZone: timeZone,
    windowStartUtc: reference,
    windowEndUtc: new Date(Date.parse(reference) + 1).toISOString(),
  }, p => stable.add(p.level + '/' + p.lord), false);
  const chapter = fromVedicDashaWindow({
    ...life,
    periods: life.periods.filter(p => p.level !== 'pratyantar' && stable.has(p.level + '/' + p.lord)),
  });
  const approved = new Set(approvedRules);
  if (environment === 'test') {
    for (const signal of [...daily.signals, ...(month?.signals ?? []), ...chapter.signals])
      if (signal.readingId) approved.add(signal.readingId);
  }

  const take = homeCopySelection(locale);
  const sentences: string[] = [];
  function add(text?: string | null) {
    for (const line of homeSentences(text ?? '', locale)) {
      if (sentences.length < 3 && safeProse(line, locale) && take(line)) sentences.push(line);
    }
  }
  const nowMs = Date.parse(reference);
  const relevant = (signal: Signal) =>
    (!intent.area || signal.lifeAreas.includes(intent.area)) &&
    (signal.factor === 'maha' || signal.factor === 'antar' ||
      (Date.parse(signal.window.startUtc) <= nowMs && nowMs < Date.parse(signal.window.endUtc)));
  const from = (signals: Signal[]) => {
    const signal = signals.find(s =>
      s.readingId && approved.has(s.readingId) && relevant(s) &&
      homeSentences(reading('vedic', s.readingId, locale) ?? '', locale).some(line => safeProse(line, locale)),
    );
    if (signal?.readingId) add(reading('vedic', signal.readingId, locale));
  };

  if (timing && !intent.month) {
    const windows = projectVedicTodayWindows(today, locale, approved);
    const cutoff = timingDate === localDate ? Date.parse(instantUtc) : Date.parse(day.startUtc);
    if (activity) {
      const election = e.calendar.computeMuhurta({
        ...timingCity, city: profile.city, activity, startUtc: day.startUtc, endUtc: day.endUtc,
        participants: [{ ...natal, chartId: profile.id }],
      });
      const ranked = election.admin.ranked.filter(w => Date.parse(w.endUtc) > cutoff);
      if (environment === 'test' && ranked.length) {
        approved.add(ranked[0].convention.activityProfile);
        for (const window of ranked)
          approved.add('vedic.muhurta.window-' + window.tone!.toLowerCase().replace(' ', '-'));
      }
      const selected = projectMuhurta({ admin: { windows: [], ranked } }, approved, locale)
        .filter(window => safeProse(window.user_text, locale)).slice(0, 3);
      if (selected.length && ranked.length) {
        add(reading('vedic', ranked[0].convention.activityProfile, locale));
        add(selected[0].user_text);
        reply.windows = selected.map(window => ({
          label: window.localized_tone,
          startUtc: new Date(window.startLocal).toISOString(),
          endUtc: new Date(window.endLocal).toISOString(),
        }));
        reply.purchaseNote = activity === 'vehicle-purchase';
      }
    } else {
      const best = windows.bestTime;
      if (best && Date.parse(best.endUtc) > cutoff) {
        const term = glossaryTerm('muhurta', locale);
        reply.windows = [{ ...best, label: term ?? copy.askTiming }];
      }
      add(windows.noWindow);
      from(daily.signals);
    }
    if (!activity || reply.windows.length) {
      reply.quiet = windows.avoidWindows.find(w => Date.parse(w.endUtc) > cutoff) ?? null;
      const panchang = e.calendar.computePanchang({ ...timingCity, instantUtc: reference });
      reply.sunriseUtc = panchang.sunriseUtc;
      reply.sunsetUtc = panchang.sunsetUtc;
    }
  } else {
    if (month) from(month.signals);
    from(daily.signals);
    from(chapter.signals);
  }

  reply.grounded = Boolean(sentences.length || reply.windows.length);
  const fallback = sentences.join(' ');
  const phrased = await phrase(sentences, locale, phrasingPort, {
    areaLabels: focusedArea ? [focusedArea] : [],
  });
  const ai = phrased.aiLine && homeSentences(phrased.aiLine, locale).every(line => safeProse(line, locale));
  return {
    ...meta,
    timingDate: timing && !intent.month ? timingDate : null,
    feed: { ...reply, text: (ai ? phrased.text : fallback) || null, aiLine: ai ? phrased.aiLine : null },
  };
}
export type AskDTO = Awaited<ReturnType<typeof buildAsk>>;
