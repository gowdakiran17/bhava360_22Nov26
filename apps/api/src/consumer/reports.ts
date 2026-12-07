import { calendarDate, resolveBirth, startOfCivilDay } from '@bhava360/core';
import type { PhrasingPort } from '@bhava360/ai';
import { numerology } from '@bhava360/engine-numerology';
import { natalChart } from '@bhava360/engine-western';
import {
  projectGochara, projectVedicDashaWindow,
  projectVedicMonth, projectVedicTransitAreas,
} from '@bhava360/engine-vedic';
import type { Locale } from '@bhava360/i18n';
import {
  fromVedicDashaWindow, fromVedicMonth, fromVedicTransitAreas,
  glossaryTerm, homeContent, homeSentences, label, type Signal,
} from '@bhava360/interpretation';
import { invalid } from './common';
import type { HomeProfile } from './home';
import { homePhrasing } from './home-phrasing';
import {
  getSwissEphemeris,
  getVedicEngine,
  getVedicDashaWindowEngine,
  getVedicTransitAreaEngine,
  getVedicMonthEngine,
} from './runtime';

export const areaKeys = ['career', 'money', 'love-marriage', 'health'] as const;
const signs = [
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
] as const;
export type Options = {
  locale: Locale;
  approvedRules: ReadonlySet<string>;
  enabled: boolean;
  numerologyEnabled?: boolean;
  environment: string;
  pin: string | null;
  now?: Date;
  phrasingPort?: PhrasingPort;
};

export function context(profile: HomeProfile, { now = new Date(), pin, environment }: Options) {
  const { id, name, city, timeZone, latitude, longitude, birthInstantUtc, timePrecision } = profile;
  let instantUtc = now.toISOString();
  if (pin !== null) {
    if (environment !== 'test' || !/^\d{4}-\d{2}-\d{2}$/.test(pin)) return invalid();
    try {
      instantUtc = resolveBirth(pin, '12:00', timeZone);
    } catch {
      return invalid();
    }
  }
  const localDate = calendarDate({ instantUtc, timeZone });
  const place = { timeZone, latitude, longitude };
  return {
    meta: { profileId: id, name, city, timeZone, instantUtc, localDate },
    place,
    natal: { ...place, birthInstantUtc, timePrecision },
  };
}

type ReportContext = ReturnType<typeof context>;
type VedicEngine = Awaited<ReturnType<typeof getVedicEngine>>;
function chartSigns(engine: VedicEngine, { natal }: ReportContext, locale: Locale) {
  const chart = engine.computeFacts(natal);
  const sign = (number?: number | null) => number ? glossaryTerm(signs[number - 1], locale) ?? null : null;
  const d1 = chart.vargas.D1?.positions;
  return {
    rising: sign(d1?.lagna?.interpretationSign),
    moon: sign(d1?.moon.interpretationSign),
  };
}

export async function buildReportsHub(profile: HomeProfile, options: Options) {
  const info = context(profile, options);
  if (!options.enabled) return { ...info.meta, availabilityReason: 'disabled' as const, feed: null };
  const [port, natalEngine] = await Promise.all([
    getSwissEphemeris(),
    getVedicEngine(),
  ]);
  const { locale } = options;
  const birthDate = calendarDate({ instantUtc: profile.birthInstantUtc, timeZone: profile.timeZone });
  const metrics = options.numerologyEnabled
    ? numerology.computeFacts({ birthDate, system: 'pythagorean' }).admin.metrics : null;
  const west = natalChart(port, info.natal);
  const term = (sign?: string | null) => sign ? glossaryTerm(sign, locale) ?? null : null;
  return {
    ...info.meta,
    availabilityReason: null,
    feed: {
      ...chartSigns(natalEngine, info, locale),
      numerologyEnabled: Boolean(metrics),
      lifePath: metrics?.['life-path'].value ?? null,
      birthday: metrics?.birthday.value ?? null,
      western: { sun: term(west.positions.sun.sign), moon: term(west.positions.moon.sign), rising: term(west.asc?.sign) },
    },
  };
}

type Dasha = ReturnType<Awaited<ReturnType<typeof getVedicDashaWindowEngine>>['computeFacts']>;
type Period = Dasha['periods'][number];
type AreaFacts = ReturnType<Awaited<ReturnType<typeof getVedicTransitAreaEngine>>['computeFacts']>;
type MonthFacts = ReturnType<Awaited<ReturnType<typeof getVedicMonthEngine>>['computeFacts']>;
type Shift = { body: 'saturn' | 'jupiter'; planet: string | null; atUtc: string; text: string | null };

function planetName(body: string, locale: Locale) {
  return label('modules/home/composer.yaml#planet-forms/' + body + '/nominative', locale)
    ?? glossaryTerm(body, locale) ?? null;
}

const modal = {
  en: /\b(may|can)\b/i,
  kn: /ಬಹುದು|ಬಹುದಾ|ಬಹುದೆ|ಬಹುದಿ/u,
  hi: /सक|संभव|शायद/u,
};
const technical = /\b(?:transits?|natal|kakshya|bindus?|ashtakavarga|dashas?|grahas?|sade sati|(?:house\s*\d+|\d+(?:st|nd|rd|th)?\s+house))\b|गोचर|जन्म ग्रह|कक्ष्या|अष्टकवर्ग|दशा|बिन्?दु|बिंदु|[0-9०-९]+\s*भाव|ಸಂಚಾರ|ಜನ್ಮಗ್ರಹ|ಕಕ್ಷ್ಯ|ಅಷ್ಟಕವರ್ಗ|ದಶ[ಾೆ]|ಬಿಂದು|[0-9೦-೯]+\s*ಭಾವ/iu;
const restricted = /[%％₹$✦]|\b(?:best months|scores?|percent(?:age)?s?|fear|doom|curse|danger|gems?|paid remedies|will|must)\b|प्रतिशत|रत्न|खतरा|ಶೇಕಡಾ|ರತ್ನ|ಅಪಾಯ/iu;

export function plainLines(copies: readonly (string | null | undefined)[], locale: Locale) {
  return [...new Set(copies.flatMap(copy => homeSentences(copy ?? '', locale))
    .filter(line => modal[locale].test(line) && !technical.test(line) && !restricted.test(line)))];
}

export function approveSignals(approved: Set<string>, signals: readonly Signal[]) {
  for (const { readingId } of signals) if (readingId) approved.add(readingId);
}

function periodCopy(facts: Dasha, period: Period, locale: Locale, approved: ReadonlySet<string>) {
  // The view formats the already-projected dates at the engine's allowed precision.
  const projected = projectVedicDashaWindow({
    ...facts, periods: [{ ...period, startUtc: null, endUtc: null }],
  }, locale, approved);
  return { lines: plainLines(projected.user_text, locale), title: projected.areas[0] ?? null };
}

export function periodDisplay(facts: Dasha, period: Period, locale: Locale, approved: ReadonlySet<string>) {
  const chapter = planetName(period.maha, locale);
  const lord = planetName(period.lord, locale);
  const { title, lines } = periodCopy(facts, period, locale, approved);
  return {
    lord: chapter && lord ? chapter + '–' + lord : null,
    start: period.startUtc,
    end: period.endUtc,
    title,
    text: lines.join(' ') || null,
  };
}

export function bigShifts(
  engine: VedicEngine, info: ReportContext, startUtc: string, endUtc: string,
  locale: Locale, approved: Set<string>, test: boolean,
): Shift[] {
  const gochara = engine.computeGochara({
    ...info.natal, startUtc, endUtc, movers: ['saturn', 'jupiter'], scope: 'window',
  });
  const rows = gochara.admin.rows.flatMap(row => {
    const { body } = row;
    if (body !== 'saturn' && body !== 'jupiter') return [];
    // A forward entry starts a new stretch. The first window is clipped to Jan 1.
    const entries = row.windows.slice(1).filter((window, index) =>
      window.sign === row.windows[index].sign % 12 + 1,
    );
    return entries.slice(0, body === 'saturn' ? 1 : 2).map(window => {
      const { startUtc: atUtc, moonHouse } = window;
      if (test && moonHouse !== null) approved.add('vedic.transits.' + body + '-moon-house-' + moonHouse);
      const copy = projectGochara({
        admin: { ...gochara.admin, rows: [{ ...row, moonHouse }] },
      }, approved, locale);
      return {
        body, planet: planetName(body, locale), atUtc,
        text: plainLines(copy.map(item => item.text), locale)[0] ?? null,
      };
    });
  });
  return rows.sort((a, b) => Date.parse(a.atUtc) - Date.parse(b.atUtc));
}

export function keyMonths(
  dasha: Dasha, months: MonthFacts[], locale: Locale, approved: ReadonlySet<string>,
  extraEdges: readonly string[] = [],
) {
  const { windowStartUtc, windowEndUtc } = dasha.window;
  // Keep the six report rows, using sub-period changes before finer changes.
  // The calendar fills a slot when the engine withholds a finer boundary.
  const edgesFor = (level: 'antar' | 'pratyantar') => dasha.boundaries.flatMap(row =>
    row.level === level && typeof row.atUtc === 'string' && Date.parse(row.atUtc) > Date.parse(windowStartUtc)
      ? [row.atUtc] : [],
  );
  const edges = [...new Set([
    ...edgesFor('antar'),
    ...extraEdges,
    ...edgesFor('pratyantar'),
    ...months.filter((_, index) => index % 2 === 0).slice(1).map(m => m.month.startUtc),
  ])].slice(0, 5);
  const starts = [windowStartUtc, ...edges.sort((a, b) => Date.parse(a) - Date.parse(b))];
  const projected = months.map(facts => {
    const approvedMatches = fromVedicMonth(facts).signals.some(s => s.readingId && approved.has(s.readingId));
    return approvedMatches ? plainLines(projectVedicMonth(facts, locale, approved).user_text, locale) : [];
  });
  return starts.map((startUtc, index) => {
    const endUtc = starts[index + 1] ?? windowEndUtc;
    const start = Date.parse(startUtc);
    const chapter = [...dasha.periods].reverse().find(p =>
      p.level !== 'maha' && typeof p.startUtc === 'string' && typeof p.endUtc === 'string'
        && Date.parse(p.startUtc) <= start && start < Date.parse(p.endUtc),
    );
    const copy = chapter ? periodCopy(dasha, chapter, locale, approved) : null;
    const month = months.findIndex(m => Date.parse(m.month.endUtc) > start);
    const text = [copy?.lines[0], projected[month]?.[0]].filter(Boolean).join(' ');
    return { startUtc, endUtc, title: copy?.title ?? null, text: text || null };
  });
}

export function areaCopy(facts: AreaFacts, locale: Locale, approved: ReadonlySet<string>) {
  const projected = projectVedicTransitAreas(facts, locale, approved);
  const watches = projectVedicTransitAreas({
    ...facts, doubleTransit: [], natalLinks: [], dashaLinks: [], kakshya: [],
  }, locale, approved);
  const content = homeContent(facts, [], approved, locale).areas;
  return areaKeys.map(area => {
    const watch = plainLines(watches.find(row => row.area === area)?.user_text ?? [], locale)[0];
    const lines = plainLines([
      content.find(row => row.area === area)?.text,
      ...(projected.find(row => row.area === area)?.user_text ?? []),
    ], locale);
    const others = lines.filter(line => line !== watch);
    return { area, watch, lines: (others.length ? others : lines).slice(0, 2) };
  });
}

export async function buildYearAhead(profile: HomeProfile, year: 2027, options: Options) {
  const info = context(profile, options);
  const meta = { ...info.meta, year, birthTimeKnown: profile.timePrecision !== 'unknown' };
  if (!options.enabled) return { ...meta, feed: null };
  const { locale, environment, phrasingPort } = options;
  const [natalEngine, dashaEngine, areaEngine, monthEngine] = await Promise.all([
    getVedicEngine(),
    getVedicDashaWindowEngine(),
    getVedicTransitAreaEngine(),
    getVedicMonthEngine(),
  ]);
  const { timeZone } = profile;
  const startUtc = startOfCivilDay(year + '-01-01', timeZone);
  const endUtc = startOfCivilDay(year + 1 + '-01-01', timeZone);
  const range = { windowStartUtc: startUtc, windowEndUtc: endUtc };
  const input = { ...info.natal, viewerTimeZone: timeZone };
  const dasha = dashaEngine.computeFacts({ ...input, ...range });
  const timeline = natalEngine.computeVimshottari(info.natal).timeline;
  const reference = Math.min(Date.parse(endUtc) - 1, Math.max(Date.parse(startUtc), Date.parse(meta.instantUtc)));
  const nominal = timeline?.flatMap(period => period.children ?? []) ?? [];
  const currentIndex = nominal.findIndex(p => Date.parse(p.startUtc) <= reference && reference < Date.parse(p.endUtc));
  const current = currentIndex < 0 ? null : nominal[currentIndex];
  const next = currentIndex < 0 ? null : nominal[currentIndex + 1];
  const at = (instant: number) => {
    const active = new Set<string>();
    const facts = dashaEngine.computeFacts({
      ...input,
      windowStartUtc: new Date(instant).toISOString(),
      windowEndUtc: new Date(instant + 1).toISOString(),
    }, p => active.add(p.level + '/' + p.lord), false);
    return { ...facts, periods: facts.periods.filter(p => active.has(p.level + '/' + p.lord)) };
  };
  const chapter = at(reference);
  // Query inside the next sub-period so its natural dates retain the engine's precision.
  const following = next ? at(Math.floor((Date.parse(next.startUtc) + Date.parse(next.endUtc)) / 2)) : null;
  const areas = areaEngine.computeFacts({ ...info.natal, ...range, areas: areaKeys });
  const months = Array.from({ length: 12 }, (_, index) => monthEngine.computeFacts({
    ...info.natal, timingCity: info.place, localDate: year + '-' + String(index + 1).padStart(2, '0') + '-01',
  }));
  const approved = new Set(options.approvedRules);
  const test = environment === 'test';
  if (test) {
    approveSignals(approved, fromVedicDashaWindow(dasha).signals);
    for (const facts of [chapter, following]) {
      if (!facts) continue;
      for (const p of facts.periods) {
        if (p.level === 'maha') approved.add('vedic.dashas-vimshottari.' + p.lord + '-maha');
        if (p.level === 'antar') approved.add('vedic.dashas-vimshottari.' + p.maha + '-' + p.lord + '-antar');
      }
    }
    for (const month of months) approveSignals(approved, fromVedicMonth(month).signals);
    approveSignals(approved, fromVedicTransitAreas(areas).signals);
  }

  const currentPeriod = current && chapter.periods.find(p => p.level === 'antar' && p.lord === current.lord);
  const nextPeriod = next && following?.periods.find(p => p.level === 'antar' && p.lord === next.lord);
  const periods = [
    currentPeriod ? periodDisplay(chapter, currentPeriod, locale, approved) : null,
    nextPeriod && following ? periodDisplay(following, nextPeriod, locale, approved) : null,
  ];
  const major = chapter.periods.find(p => p.level === 'maha');
  const shifts = bigShifts(natalEngine, info, startUtc, endUtc, locale, approved, test);
  const windows = keyMonths(dasha, months, locale, approved);
  const baseAreas = areaCopy(areas, locale, approved);
  const summaryLines = plainLines([
    homeSentences(periods[0]?.text ?? '', locale)[0],
    ...shifts.map(shift => shift.text),
    homeSentences(periods[1]?.text ?? '', locale)[0],
    windows[0]?.text,
  ], locale).slice(0, 3);
  const tipsLines = plainLines(baseAreas.map(area => area.watch), locale);
  const firstName = profile.name.trim().split(/\s+/)[0];
  const overview = homePhrasing(phrasingPort, profile.id, meta.localDate, 'year-' + year, locale);
  const phrasedAreas = homePhrasing(phrasingPort, profile.id, meta.localDate, 'year-areas-' + year, locale);
  const [summary, tips, publicAreas] = await Promise.all([
    overview('short', summaryLines, { firstName, areaLabels: [] }),
    overview('tips', tipsLines, { firstName, areaLabels: [] }),
    Promise.all(baseAreas.map(async ({ area, lines }) => {
      const areaLabel = label('life-areas/catalog.yaml#' + area, locale);
      const result = await phrasedAreas(area, lines, { firstName, areaLabels: areaLabel ? [areaLabel] : [] });
      const safe = result.aiLine && plainLines([result.aiLine], locale).join(' ') === result.aiLine;
      return { area, text: (safe ? result.text : lines.join(' ')) || null, ai: Boolean(safe) };
    })),
  ]);

  function checklist(result: typeof summary, fallback: string[]) {
    const lines = result.aiLine && plainLines([result.aiLine], locale);
    return lines && lines.join(' ') === result.aiLine
      ? { lines, ai: true } : { lines: fallback, ai: false };
  }
  return {
    ...meta,
    feed: {
      ...chartSigns(natalEngine, info, locale),
      periods,
      periodNote: major ? periodCopy(chapter, major, locale, approved).lines[0] ?? null : null,
      shifts, windows, areas: publicAreas,
      summary: checklist(summary, summaryLines), tips: checklist(tips, tipsLines),
    },
  };
}

export type ReportsHubDTO = Awaited<ReturnType<typeof buildReportsHub>>;
export type YearAheadDTO = Awaited<ReturnType<typeof buildYearAhead>>;
