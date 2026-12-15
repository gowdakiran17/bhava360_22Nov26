import { westernAreaLines } from './western-areas';
import { calendarDate, calendarWindow } from '@bhava360/core';
import { numerology, projectNumerology } from '@bhava360/engine-numerology';
import { createWesternEngine, projectWestern } from '@bhava360/engine-western';
import { projectVedicTransitAreas } from '@bhava360/engine-vedic';
import type { Locale } from '@bhava360/i18n';
import { fromVedicTransitAreas, homeContent, homeCopySelection, validPhrasing } from '@bhava360/interpretation';
import { chartContext } from './chart-context';
import type { HomeProfile } from './home';
import { getSwissEphemeris, getVedicEngine, getVedicTransitAreaEngine } from './runtime';

type Modules = { westernFeatures?: readonly string[]; western: boolean; numerology: boolean };
const disabled = { western: false, numerology: false };
type TransitFacts = ReturnType<Awaited<ReturnType<typeof getVedicTransitAreaEngine>>['computeFacts']>;
const windows = new Map<string, TransitFacts>();
const cache = new Map<string, Promise<Awaited<ReturnType<typeof areaFeed>>>>();

async function areaFeed(
  profile: HomeProfile, locale: Locale, approvedRules: ReadonlySet<string>, test: boolean, day: string, modules: Modules,
) {
  const [engine, natal] = await Promise.all([getVedicTransitAreaEngine(), getVedicEngine()]);
  const periods = ['day', 'week', 'month'] as const;
  const areas = ['career', 'money', 'love-marriage', 'health', 'family-home', 'learning', 'business', 'children', 'travel-relocation', 'spirituality'] as const;
  const bounds = periods.map(period => calendarWindow(day, period, profile.timeZone));
  const windowStartUtc = bounds[1].startUtc < bounds[2].startUtc ? bounds[1].startUtc : bounds[2].startUtc;
  const windowEndUtc = bounds[1].endUtc > bounds[2].endUtc ? bounds[1].endUtc : bounds[2].endUtc;
  const windowKey = JSON.stringify([
    profile.id, profile.birthInstantUtc, profile.timeZone, profile.timePrecision,
    profile.latitude, profile.longitude, windowStartUtc, windowEndUtc,
  ]);
  let window = windows.get(windowKey);
  if (!window) {
    // Search ingresses once for the shared interval, then project the three civil windows.
    window = engine.computeFacts({ ...profile, windowStartUtc, windowEndUtc, areas: [...areas] });
    if (windows.size >= 16) windows.delete(windows.keys().next().value!);
    windows.set(windowKey, window);
  }
  const source = window;
  const scopes = bounds.map(({ startUtc, endUtc }) => {
    const start = Date.parse(startUtc);
    const end = Date.parse(endUtc);
    function clip<T extends { startUtc: string; endUtc: string }>(rows: T[]) {
      return rows.flatMap(row => {
        const from = Date.parse(row.startUtc), to = Date.parse(row.endUtc);
        if (from >= end || to <= start) return [];
        return [{
          ...row,
          startUtc: from < start ? startUtc : row.startUtc,
          endUtc: to > end ? endUtc : row.endUtc,
        }];
      });
    }
    const facts = {
      ...source,
      window: { windowStartUtc: startUtc, windowEndUtc: endUtc },
      areas: source.areas.map(row => ({
        ...row, support: clip(row.support), challenge: clip(row.challenge), watches: clip(row.watches),
      })),
      doubleTransit: clip(source.doubleTransit), saturn: clip(source.saturn),
      natalLinks: clip(source.natalLinks), dashaLinks: clip(source.dashaLinks), kakshya: clip(source.kakshya),
    };
    const approved = new Set(approvedRules);
    if (test) for (const { readingId } of fromVedicTransitAreas(facts).signals)
      if (readingId) approved.add(readingId);
    const copy = homeContent(facts, [], approved, locale, 'consumer').areas;
    const projected = projectVedicTransitAreas(facts, locale, approved);
    const watches = projectVedicTransitAreas({
      ...facts, doubleTransit: [], natalLinks: [], dashaLinks: [], kakshya: [],
    }, locale, approved);
    return areas.map(area => {
      const take = homeCopySelection(locale, 'consumer');
      const lines = (items: (string | null | undefined)[]) => items.flatMap(item => {
        const text = take(item);
        return text && validPhrasing(text, text, locale, []) ? [text] : [];
      });
      const summary = copy.find(row => row.area === area);
      const watch = lines(watches.find(row => row.area === area)?.user_text ?? []);
      const support = lines([summary?.text, ...(projected.find(row => row.area === area)?.user_text ?? [])]).filter(line => !watch.includes(line));
      return { area, tone: summary?.tone ?? null, watch, support };
    });
  });
  const at = Date.parse(calendarWindow(day, 'day', profile.timeZone).startUtc);
  const timeline = profile.timePrecision === 'known' ? natal.computeVimshottari(profile).timeline ?? [] : [];
  const current = timeline.find(p => Date.parse(p.startUtc) <= at && at < Date.parse(p.endUtc));
  const upcoming = [...(current?.children ?? []), ...timeline]
    .filter(p => Date.parse(p.startUtc) > at)
    .sort((a, b) => Date.parse(a.startUtc) - Date.parse(b.startUtc))
    .slice(0, 6);
  const publicLines = (raw: string[]) => {
    const take = homeCopySelection(locale, 'consumer');
    return raw.flatMap(item => {
      const line = take(item);
      return line && validPhrasing(line, line, locale, []) ? [line] : [];
    }).slice(0, 2);
  };
  const birthDate = calendarDate({ instantUtc: profile.birthInstantUtc, timeZone: profile.timeZone });
  const western = modules.western
    ? projectWestern(createWesternEngine(await getSwissEphemeris()).computeFacts(profile), locale, approvedRules)
    : null;
  const extras = modules.western && modules.westernFeatures?.length
    ? westernAreaLines(await getSwissEphemeris(), profile, locale, approvedRules, modules.westernFeatures, bounds[0])
    : [];
  const westernLines = [...new Set([...publicLines(western?.user_text ?? []), ...publicLines(extras)])];
  const numbers = modules.numerology
    ? projectNumerology(numerology.computeFacts({ system: 'pythagorean', birthDate, targetDate: day }), locale, approvedRules)
    : null;
  return { scopes, upcoming, western: westernLines, numerology: publicLines(numbers?.user_text ?? []) };
}

export async function buildChartAreas(
  profile: HomeProfile, locale: Locale, approved: ReadonlySet<string>, enabled: boolean,
  environment: string, pin: string | null, now = new Date(), modules: Modules = disabled,
) {
  const { meta, planet } = chartContext(profile, locale, environment, pin, now, 'areas');
  if (!enabled) return { ...meta, feed: null };
  const key = JSON.stringify([
    profile.id, profile.birthInstantUtc, profile.timePrecision, profile.timeZone,
    profile.latitude, profile.longitude, meta.localDate, locale, environment, modules, [...approved].sort(),
  ]);
  let pending = cache.get(key);
  if (!pending) {
    pending = areaFeed(profile, locale, approved, environment === 'test', meta.localDate, modules).catch(error => {
      cache.delete(key);
      throw error;
    });
    if (cache.size >= 64) cache.delete(cache.keys().next().value!);
    cache.set(key, pending);
  }
  const { scopes, upcoming, western, numerology } = await pending;
  return {
    ...meta,
    feed: {
      western: modules.western ? western : null,
      numerology: modules.numerology ? numerology : null,
      areas: scopes[2].map((month, index) => ({
        area: month.area, month, today: scopes[0][index], week: scopes[1][index],
      })),
      changes: upcoming.map(({ startUtc, lord }) => ({
        startUtc, lord: planet(lord), day: calendarDate({ instantUtc: startUtc, timeZone: profile.timeZone }),
      })),
    },
  };
}

export type ChartAreasDTO = Awaited<ReturnType<typeof buildChartAreas>>;
