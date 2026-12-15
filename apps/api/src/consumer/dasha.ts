import type { PhrasingPort } from '@bhava360/ai';
import { calendarDate } from '@bhava360/core';
import { projectVedicDashaWindow } from '@bhava360/engine-vedic';
import { catalogue, dashaCatalogue, type Locale } from '@bhava360/i18n';
import { fromVedicDashaWindow, homeCopySelection, reading, validPhrasing } from '@bhava360/interpretation';
import { invalid } from './common';
import { chartContext } from './chart-context';
import type { HomeProfile } from './home';
import { getVedicEngine, getVedicDashaWindowEngine } from './runtime';

const yoginiLabels = {
  Mangala: 'dashaSystemMangala', Pingala: 'dashaSystemPingala', Dhanya: 'dashaSystemDhanya',
  Bhramari: 'dashaSystemBhramari', Bhadrika: 'dashaSystemBhadrika', Ulka: 'dashaSystemUlka',
  Siddha: 'dashaSystemSiddha', Sankata: 'dashaSystemSankata',
} as const;

const signLabels = {
  aries: 'Aries', taurus: 'Taurus', gemini: 'Gemini', cancer: 'Cancer',
  leo: 'Leo', virgo: 'Virgo', libra: 'Libra', scorpio: 'Scorpio',
  sagittarius: 'Sagittarius', capricorn: 'Capricorn', aquarius: 'Aquarius', pisces: 'Pisces',
} as const;

async function systemFeed(profile: HomeProfile, locale: Locale, instantUtc: string, system: 'yogini' | 'chara' | 'narayana' | 'ashtottari', approved: ReadonlySet<string>) {
  const engine = await getVedicEngine();
  const copy = dashaCatalogue(locale);
  const labels = catalogue(locale);
  const { birthInstantUtc, timePrecision, timeZone, latitude, longitude } = profile;
  const birth = { birthInstantUtc, timePrecision, timeZone };
  const at = Date.parse(instantUtc);
  const contains = ({ startUtc, endUtc }: { startUtc: string; endUtc: string }) =>
    Date.parse(birthInstantUtc) <= at && Date.parse(startUtc) <= at && at < Date.parse(endUtc);
  const yoginiKey = (lord: string) => yoginiLabels[lord as keyof typeof yoginiLabels];
  const yoginiRow = ({ lord, startUtc, endUtc }: { lord: string; startUtc: string; endUtc: string }) =>
    ({ lord: copy[yoginiKey(lord)], startUtc, endUtc });
  const yogini = system === 'yogini' ? engine.computeYogini(birth).timeline ?? [] : [];
  const chart = { ...birth, latitude, longitude };
  const signPeriods = system === 'chara' ? engine.computeChara(chart).timeline ?? []
    : system === 'narayana' ? engine.computeNarayana(chart).timeline ?? [] : [];
  const ashtottari = system === 'ashtottari'
    ? engine.computeAshtottari({ ...birth, latitude, longitude }) : [];
  const planetRow = ({ lord, startUtc, endUtc }: { lord: string; startUtc: string; endUtc: string }) =>
    ({ lord: copy[lord as 'sun' | 'moon' | 'mars' | 'mercury' | 'saturn' | 'jupiter' | 'rahu' | 'venus'], startUtc, endUtc });
  const id = 'vedic.dashas-ashtottari.conditional-cycle';
  const line = ashtottari.length && approved.has(id)
    ? homeCopySelection(locale, 'consumer')(reading('vedic', id, locale)) : null;
  const meaning = line && validPhrasing(line, line, locale, []) ? line : null;
  const mainPeriods: { lord: string; startUtc: string; endUtc: string; years?: number; text: string | null }[] = [
    ...ashtottari.map(p => ({ ...planetRow(p), text: meaning })),
    ...yogini.map(p => ({ ...yoginiRow(p), text: copy[`${yoginiKey(p.lord)}Meaning`] })),
    ...signPeriods.map(({ sign, years, startUtc, endUtc }) => {
      const name = signLabels[sign as keyof typeof signLabels];
      return { lord: labels[`chart${name}`], startUtc, endUtc, years, text: system === 'chara' ? copy[`dashaSystem${name}Meaning`] : null };
    }),
  ];
  // The Chara engine marks its unverified children as admin-only.
  const subPeriods: { lord: string; startUtc: string; endUtc: string }[] = system === 'ashtottari'
    ? ashtottari.find(contains)?.children?.map(planetRow) ?? []
    : yogini.find(contains)?.children?.map(yoginiRow) ?? [];
  const current = (p: (typeof subPeriods)[number] | undefined) =>
    p ? { lord: p.lord, start: p.startUtc, end: p.endUtc } : null;
  const next = (periods: typeof subPeriods) => {
    const p = periods.find(({ startUtc }) => Date.parse(startUtc) > at);
    return p ? { lord: p.lord, startUtc: p.startUtc, endUtc: p.endUtc } : null;
  };
  const major = mainPeriods.find(contains);
  return {
    birthDate: calendarDate({ instantUtc: birthInstantUtc, timeZone }),
    mainPeriods, missingBirthTime: timePrecision === 'unknown', subPeriods, finerPeriods: [],
    main: current(major), sub: current(subPeriods.find(contains)),
    nextMain: next(mainPeriods), nextSub: next(subPeriods),
    overview: { text: major?.text ?? null, aiLine: null },
    subReading: { text: null, aiLine: null },
    areas: [],
  };
}

export async function buildDasha(
  profile: HomeProfile,
  locale: Locale,
  approvedRules: ReadonlySet<string>,
  enabled: boolean,
  environment: string,
  pin: string | null,
  now = new Date(),
  phrasingPort?: PhrasingPort,
  system?: string | null,
) {
  const context = chartContext(profile, locale, environment, pin, now, 'dasha', phrasingPort);
  const { meta } = context;
  const copy = dashaCatalogue(locale);
  const planet = (body: string) =>
    /^(sun|moon|mars|mercury|jupiter|venus|saturn|rahu|ketu)$/.test(body)
      ? copy[body as 'sun' | 'moon' | 'mars' | 'mercury' | 'jupiter' | 'venus' | 'saturn' | 'rahu' | 'ketu']
      : context.planet(body);
  if (!enabled) return { ...meta, feed: null };
  if (system === 'yogini' || system === 'chara' || system === 'narayana' || system === 'ashtottari')
    return { ...meta, feed: await systemFeed(profile, locale, meta.instantUtc, system, approvedRules) };
  if (system != null && system !== 'vimshottari') return invalid();
  const dashaEngine = await getVedicDashaWindowEngine();
  const { birthInstantUtc, timePrecision, latitude, longitude, timeZone } = profile;
  const birth = { birthInstantUtc, timePrecision, timeZone };
  const { instantUtc } = meta;
  const at = Date.parse(instantUtc);
  const window = (start: string, end: string) => dashaEngine.computeFacts({
    ...birth, latitude, longitude, viewerTimeZone: timeZone,
    windowStartUtc: start, windowEndUtc: end,
  }, undefined, false);
  const facts = window(instantUtc, new Date(at + 1).toISOString());
  const precise = facts.tier === 'A';
  const timeline = precise ? (await getVedicEngine()).computeVimshottari(birth).timeline ?? [] : [];
  type Period = (typeof timeline)[number];
  const contains = (p: Period) => Date.parse(p.startUtc) <= at && at < Date.parse(p.endUtc);
  const active = Date.parse(birthInstantUtc) <= at ? facts.periods : [];
  const maha = active.find(p => p.level === 'maha');
  const antar = active.find(p => p.level === 'antar');
  const current = timeline.find(contains);
  const subPeriods = current?.children ?? [];
  const currentSub = antar && subPeriods.find(contains);
  const finer = new Map<string, { lord: string | null; startUtc: string; endUtc: string }>();
  if (precise && currentSub) {
    // The window engine accepts at most 400 days and can return a period in two slices.
    const end = Date.parse(currentSub.endUtc);
    for (let start = Date.parse(currentSub.startUtc); start < end;) {
      const stop = Math.min(start + 399 * 86400000, end);
      const slice = window(new Date(start).toISOString(), new Date(stop).toISOString());
      for (const p of slice.periods) {
        if (p.level !== 'pratyantar' || typeof p.startUtc !== 'string' || typeof p.endUtc !== 'string') continue;
        if (Date.parse(p.startUtc) < Date.parse(currentSub.startUtc) || Date.parse(p.endUtc) > end) continue;
        finer.set(p.startUtc, { lord: planet(p.lord), startUtc: p.startUtc, endUtc: p.endUtc });
      }
      start = stop;
    }
  }
  const approved = new Set(approvedRules);
  if (environment === 'test') {
    for (const signal of fromVedicDashaWindow({ ...facts, periods: active }).signals)
      if (signal.readingId) approved.add(signal.readingId);
  }
  function copyFor(periods: typeof active) {
    return projectVedicDashaWindow({
      ...facts,
      periods: periods.map(p => ({ ...p, startUtc: null, endUtc: null })),
    }, locale, approved);
  }
  const chapter = copyFor(active.filter(p => p.level !== 'pratyantar'));
  const detail = copyFor(active.filter(p => p.level !== 'maha'));
  const [overview, subReading] = await Promise.all([
    context.reading('chapter', chapter.user_text, chapter.areas),
    antar?.lord === 'mars' ? { text: catalogue(locale).homeMarsSubPeriod, aiLine: null }
      : context.reading('sub-period', detail.user_text, detail.areas),
  ]);
  const row = ({ lord, startUtc, endUtc }: Period) => ({
    lord: planet(lord), startUtc, endUtc,
  });
  function currentPeriod(p: typeof maha) {
    return p ? { lord: planet(p.lord), start: p.startUtc, end: p.endUtc } : null;
  }
  function next(periods: Period[]) {
    const period = periods.find(p => Date.parse(p.startUtc) > at);
    return period ? row(period) : null;
  }
  function mainCopy(lord: string) {
    const id = 'vedic.dashas-vimshottari.' + lord + '-maha';
    if (!approved.has(id) && environment !== 'test') return null;
    const line = homeCopySelection(locale, 'consumer')(reading('vedic', id, locale));
    return line && validPhrasing(line, line, locale, []) ? line : null;
  }
  return {
    ...meta,
    feed: {
      birthDate: calendarDate({ instantUtc: birthInstantUtc, timeZone }),
      mainPeriods: timeline.map(p => ({ ...row(p), text: mainCopy(p.lord) })),
      missingBirthTime: timePrecision === 'unknown',
      subPeriods: subPeriods.map(row),
      finerPeriods: [...finer.values()],
      main: currentPeriod(maha), sub: currentPeriod(antar),
      nextMain: next(timeline), nextSub: next(subPeriods),
      overview, subReading,
      areas: chapter.areas,
    },
  };
}

export type DashaDTO = Awaited<ReturnType<typeof buildDasha>>;
