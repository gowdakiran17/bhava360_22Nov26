import { clockFormatter } from '@bhava360/i18n';
import { horaryOptions, parseHorary } from './horary';
import type { PhrasingPort } from '@bhava360/ai';
import { calendarDate, resolveBirth } from '@bhava360/core';
import {
  projectPrashna, projectVedicTodayWindows,
} from '@bhava360/engine-vedic';
import { catalogue, horaryCopy, type Locale } from '@bhava360/i18n';
import {
  fromVedicDashaWindow, fromVedicToday,
  hasHomeTechnicalCopy, homeCopySelection, homeSentences, label, message, phrase, reading, type Signal,
} from '@bhava360/interpretation';
import { askContext, askDate, askIntent } from './ask-question';
import { invalid } from './common';
import type { HomeProfile } from './home';
import {
  getVedicTodayEngine,
  getVedicDashaWindowEngine,
  getVedicEngine,
} from './runtime';

import { activityWindows, goodDaylight, localBand, timingInput, askPanchang, matchesArea, type OtherDate, type Range, type RatedRange } from './ask-timing';
type AskWindow = RatedRange & { label: string; general?: boolean };
type Answer = {
  title: string;
  text: string | null;
  aiLine: string | null;
  boundary?: NonNullable<ReturnType<typeof askIntent>['boundary']>;
  windows: AskWindow[];
  quiet: Range | null;
  sunriseUtc: string | null;
  sunsetUtc: string | null;
  purchaseNote: boolean;
  grounded: boolean;
  otherDates: OtherDate[] | null;
  context: string;
};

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
  modal[locale].test(line) && !hasHomeTechnicalCopy(line, locale) && !restricted.test(line) && !/[{}]/.test(line);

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
  inspectRules?: (ruleIds: readonly string[]) => void,
) {
  const { timeZone } = profile;
  const instantUtc = askInstant(pin, environment, timeZone, now);
  const localDate = calendarDate({ instantUtc, timeZone });
  const intent = askIntent(question, locale);
  const meta = { profileId: profile.id, timeZone, instantUtc, localDate, timingDate: null as string | null };
  const reply: Answer = {
    title: catalogue(locale).askForYou, text: null, aiLine: null, windows: [],
    quiet: null, sunriseUtc: null, sunsetUtc: null, purchaseNote: false, grounded: false, otherDates: null, context: question,
  };
  if (!enabled) return { ...meta, feed: null };
  if (intent.boundary) {
    return {
      ...meta,
      feed: { ...reply, boundary: intent.boundary, text: message('shared/boundaries/responses.yaml#messages/' + intent.boundary, locale) },
    };
  }
  const copy = catalogue(locale);
  const selection = parseHorary(question, locale);
  if (selection) {
    const { category, number } = selection;
    const options = horaryOptions(approvedRules);
    const labels = horaryCopy[locale];
    const title = number === undefined ? labels.title : labels.kp;
    const unavailable = { ...meta, feed: { ...reply, title, text: labels.unavailable } };
    if (!options?.categories.includes(category) || !(number === undefined ? options.standard : options.kp))
      return unavailable;
    const engine = await getVedicEngine();
    const result = engine.computePrashna({
      category, ...(number === undefined ? { method: 'standard' as const } : { method: 'kp-number' as const, number }),
      place: { latitude: profile.latitude, longitude: profile.longitude, timeZone },
      accepted: { utc: instantUtc }, horizonDays: 30,
    });
    const view = projectPrashna(result, locale, approvedRules);
    if (!view) return unavailable;
    const text = 'user_text' in view ? view.user_text : 'message' in view ? view.message
      : [view.leaning, ...view.reason_copy].join(' ');
    if (!text || restricted.test(text) || hasHomeTechnicalCopy(text, locale)) return unavailable;
    return { ...meta, feed: { ...reply, title, text, grounded: true } };
  }
  const requestedDate = askDate(question, locale, localDate, timeZone);
  if (requestedDate === null) return { ...meta, feed: { ...reply, text: copy.askNoWindow } };
  const earlier = intent.timing && !intent.area
    ? earlierQuestions.find(previous => {
      const context = askIntent(previous, locale);
      return !context.boundary && (intent.activity ? context.activity === intent.activity : context.area || context.activity);
    })
    : undefined;
  const previousIntent = earlier ? askIntent(earlier, locale) : {};
  const area = intent.area ?? previousIntent.area;
  const activity = intent.activity ?? (intent.area ? undefined : previousIntent.activity);
  const focusedArea = area && label('life-areas/catalog.yaml#' + area, locale);
  reply.title = focusedArea || (activity && {
    'vehicle-purchase': copy.askActivityVehicle,
    'joining-job': copy.plannerWork,
    signing: copy.askActivitySigning,
    purchase: copy.askActivityPurchase,
    'important-talk': copy.askActivityTalk,
    travel: copy.plannerTravel,
  }[activity]) || (intent.timing ? copy.askTiming : copy.askForYou);
  reply.context = askContext(intent.area || intent.activity ? question : earlier ?? question, locale);
  const { period } = intent;
  const guidance = area && {
    career: copy.askCareerGuidance, money: copy.askMoneyGuidance, 'love-marriage': copy.askLoveGuidance,
  }[area];
  if (period && !requestedDate) {
    const periodLabel = period === 'month' ? copy.askThisMonth : copy.askThisYear;
    const text = area === 'career' && period === 'month' ? copy.askCareerMonth
      : area === 'money' && period === 'year' ? copy.askMoneyYear
      : area === 'love-marriage' ? copy.askLovePeriod.replace('{period}', periodLabel)
      : [guidance, copy.askPeriodGuidance.replace('{period}', periodLabel)].filter(Boolean).join(' ');
    return { ...meta, feed: { ...reply, text } };
  }
  if (profile.timePrecision === 'unknown') {
    return { ...meta, feed: { ...reply, text: copy.askBirthTimeHelp } };
  }
  const timingDate = requestedDate ?? (earlier && askDate(earlier, locale, localDate, timeZone)) ?? localDate;
  const reference = timingDate === localDate ? instantUtc : resolveBirth(timingDate, '12:00', timeZone);
  const input = timingInput(profile, timingDate);
  const [todayEngine, dashaEngine, calendar] = await Promise.all([
    getVedicTodayEngine(), getVedicDashaWindowEngine(), getVedicEngine(),
  ]);
  const today = todayEngine.computeFacts(input);
  const daily = fromVedicToday(today);
  const stable = new Set<string>();
  const life = dashaEngine.computeFacts({
    ...input,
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
    for (const signal of [...daily.signals, ...chapter.signals])
      if (signal.readingId) approved.add(signal.readingId);
  }

  const take = homeCopySelection(locale, 'consumer');
  const sentences: string[] = [];
  const readingRules = new Set<string>();
  function add(text?: string | null) {
    for (const line of homeSentences(text ?? '', locale)) {
      if (sentences.length < 3 && safeProse(line, locale) && take(line)) sentences.push(line);
    }
  }
  const nowMs = Date.parse(reference);
  const relevant = (signal: Signal) =>
    (!area || signal.lifeAreas.includes(area)) &&
    (signal.factor === 'maha' || signal.factor === 'antar' ||
      (Date.parse(signal.window.startUtc) <= nowMs && nowMs < Date.parse(signal.window.endUtc)));
  const from = (signals: Signal[]) => {
    const signal = signals.find(s =>
      s.readingId && approved.has(s.readingId) && relevant(s) &&
      homeSentences(reading('vedic', s.readingId, locale) ?? '', locale).some(line => safeProse(line, locale)),
    );
    if (signal?.readingId) {
      add(reading('vedic', signal.readingId, locale));
      readingRules.add(signal.readingId);
    }
  };

  from(daily.signals);
  from(chapter.signals);
  const windows = projectVedicTodayWindows(today, locale, approved);
  const panchang = askPanchang(calendar, profile, timingDate);
  reply.sunriseUtc = panchang.sunriseUtc;
  reply.sunsetUtc = panchang.sunsetUtc;
  reply.quiet = windows.avoidWindows[0] ?? null;
  reply.purchaseNote = activity === 'vehicle-purchase';
  const primary = activity
    ? activityWindows(calendar, profile, timingDate, activity, approved, locale, environment)
    : windows.bestTime ? [{ ...windows.bestTime, tone: 'Supportive' as const }] : [];
  const fits = (w: Range) => today.segments.some(s => matchesArea(s, area) &&
    Date.parse(s.startUtc) < Date.parse(w.endUtc) && Date.parse(w.startUtc) < Date.parse(s.endUtc));
  const extra = goodDaylight(panchang, windows.avoidWindows)
    .sort((a, b) => Number(fits(b)) - Number(fits(a)))
    .map(w => ({ ...w, general: Boolean(activity), tone: 'Supportive' as const }));
  const candidates = [...primary.slice(0, 1), ...primary.slice(1).filter(w => w.tone === 'Supportive'),
    ...extra, ...primary.slice(1).filter(w => w.tone === 'Steady')];
  const bands = new Map<number, AskWindow>();
  for (const window of candidates) {
    if (!reply.sunriseUtc || !reply.sunsetUtc || Date.parse(window.startUtc) < Date.parse(reply.sunriseUtc) ||
        Date.parse(window.endUtc) > Date.parse(reply.sunsetUtc)) continue;
    const band = localBand(window.startUtc, timeZone);
    if (!bands.has(band)) bands.set(band, {
      ...window, label: 'general' in window && window.general ? copy.askGeneralWindow
        : window.tone === 'Supportive' ? copy.askPlainSupportive : copy.askPlainSteady,
    });
  }
  reply.windows = [...bands.values()];
  reply.grounded = Boolean(sentences.length || reply.sunriseUtc);
  if (inspectRules) {
    const at = Date.parse(reply.windows[0]?.startUtc ?? reference);
    const segment = today.segments.find(s => Date.parse(s.startUtc) <= at && at < Date.parse(s.endUtc));
    inspectRules([...new Set([...(segment?.ruleIds ?? []), ...readingRules])]);
  }
  const first = reply.windows[0];
  const range = clockFormatter(locale, { timeZone });
  const datedGuidance = requestedDate && !activity && (
    area === 'career' ? copy.askCareerDate : area === 'money' ? copy.askMoneyDate
      : area === 'love-marriage' ? copy.askLoveDate : copy.askDateGuidance
  );
  const dateLabel = requestedDate && new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(requestedDate + 'T12:00:00Z'));
  const specific = datedGuidance && dateLabel ? datedGuidance.replace('{date}', dateLabel) : undefined;
  const ordinaryFallback = sentences.join(' ') || (first
    ? (first.general ? copy.askGeneralWindowIntro : copy.askWindowIntro).replace('{time}', range.formatRange(new Date(first.startUtc), new Date(first.endUtc)))
    : copy.askNoWindow);
  const activityLabel = activity && {
    'vehicle-purchase': copy.askActivityVehicle,
    'joining-job': copy.plannerWork,
    signing: copy.askActivitySigning,
    purchase: copy.askActivityPurchase,
    'important-talk': copy.askActivityTalk,
    travel: copy.plannerTravel,
  }[activity];
  const date = new Intl.DateTimeFormat(locale === 'en' ? 'en-IN' : locale, {
    day: 'numeric', month: 'long', timeZone: 'UTC',
  }).format(new Date(timingDate + 'T12:00:00Z'));
  const fallback = activityLabel
    ? (reply.windows.some(window => !window.general) ? copy.askActivityHeadline : copy.askActivityGeneralHeadline)
      .replace('{activity}', () => locale === 'en' ? activityLabel.toLowerCase() : activityLabel).replace('{date}', date)
    : specific ?? ordinaryFallback;
  const phrased = await phrase(activityLabel ? [fallback] : sentences, locale, specific ? undefined : phrasingPort, {
    areaLabels: focusedArea ? [focusedArea] : [],
  });
  const ai = phrased.aiLine && homeSentences(phrased.aiLine, locale).every(line => safeProse(line, locale));
  return {
    ...meta,
    timingDate,
    feed: { ...reply, text: (ai ? phrased.text : fallback) || null, aiLine: ai ? phrased.aiLine : null },
  };
}
export type AskDTO = Awaited<ReturnType<typeof buildAsk>>;
