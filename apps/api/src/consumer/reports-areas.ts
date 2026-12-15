import type { PoolClient } from 'pg';
import { calendarDate, startOfCivilDay } from '@bhava360/core';
import { numerology, projectNumerology } from '@bhava360/engine-numerology';
import { natalChart, projectWestern } from '@bhava360/engine-western';
import { catalogue } from '@bhava360/i18n';
import { fromVedicDashaWindow, fromVedicTransitAreas, glossaryTerm } from '@bhava360/interpretation';
import { numerologyNameNumber } from './name-decision';
import { invalid } from './common';
import type { HomeProfile } from './home';
import {
  approveSignals, areaCopy, areaKeys, bigShifts, buildReportsHub, buildYearAhead, context, keyMonths,
  periodDisplay, plainLines, type Options,
} from './reports';
import { getSwissEphemeris, getVedicDashaWindowEngine, getVedicEngine, getVedicTransitAreaEngine } from './runtime';

export type ReportArea = typeof areaKeys[number];
export type ReportKind = ReportArea | 'numerology' | 'western';

export function reportKind(value: string | null): ReportKind {
  if (value === 'numerology' || value === 'western') return value;
  const area = areaKeys.find(key => key === value);
  return area ?? invalid();
}

const practical = {
  career: ['reportLiveCareerAction', 'reportLiveCareerWatch'],
  'love-marriage': ['reportLiveRelationshipsAction', 'reportLiveRelationshipsWatch'],
  money: ['reportLiveMoneyAction', 'reportLiveMoneyWatch'],
  health: ['reportLiveHealthAction', 'reportLiveHealthWatch'],
} as const;

function monthAfter(date: string, offset: number) {
  const [year, month, day] = date.split('-').map(Number);
  const last = new Date(Date.UTC(year, month + offset, 0));
  last.setUTCDate(Math.min(day, last.getUTCDate()));
  return last.toISOString().slice(0, 10);
}

function inputs(profile: HomeProfile, options: Options) {
  const info = context(profile, options);
  const { profileId, timeZone, localDate } = info.meta;
  return { info, meta: { profileId, timeZone, localDate }, locale: options.locale };
}

async function buildAreas(profile: HomeProfile, options: Options) {
  const { info, meta, locale } = inputs(profile, options);
  const c = catalogue(locale);
  const test = options.environment === 'test';
  const approved = new Set(options.approvedRules);
  const [natal, periods, areas] = await Promise.all([
    getVedicEngine(), getVedicDashaWindowEngine(), getVedicTransitAreaEngine(),
  ]);
  const fromMonth = (offset: number) => startOfCivilDay(monthAfter(meta.localDate, offset), meta.timeZone);
  const startUtc = fromMonth(0);
  const endUtc = fromMonth(12);
  const range = { windowStartUtc: startUtc, windowEndUtc: endUtc };
  const dasha = periods.computeFacts({ ...info.natal, ...range, viewerTimeZone: meta.timeZone });
  if (test) approveSignals(approved, fromVedicDashaWindow(dasha).signals);
  const activeKeys = new Set<string>();
  const chapterFacts = periods.computeFacts({
    ...info.natal,
    viewerTimeZone: meta.timeZone,
    windowStartUtc: startUtc,
    windowEndUtc: new Date(Date.parse(startUtc) + 1000).toISOString(),
  }, period => activeKeys.add(period.level + '/' + period.lord), false);
  const active = chapterFacts.periods.find(p => p.level === 'antar' && activeKeys.has(p.level + '/' + p.lord));
  if (test && active) {
    approved.add('vedic.dashas-vimshottari.' + active.maha + '-' + active.lord + '-antar');
    approved.add('vedic.dashas-vimshottari.' + active.maha + '-maha');
  }
  const chapter = active ? periodDisplay(chapterFacts, active, locale, approved) : null;
  const shifts = bigShifts(natal, info, startUtc, endUtc, locale, approved, test);
  const windows = keyMonths(dasha, [], locale, approved, [
    ...shifts.map(shift => shift.atUtc), fromMonth(3), fromMonth(6), fromMonth(9),
  ]);
  // Read the opening day of each dated window. The chapter and slow shifts
  // supply the year-long context without running daily or monthly calendars.
  const readings = windows.map(({ startUtc, endUtc }) => {
    const firstDayEnd = new Date(Math.min(Date.parse(endUtc), Date.parse(startUtc) + 86_400_000)).toISOString();
    const facts = areas.computeFacts({
      ...info.natal, windowStartUtc: startUtc, windowEndUtc: firstDayEnd, areas: areaKeys,
    });
    if (test) approveSignals(approved, fromVedicTransitAreas(facts).signals);
    return areaCopy(facts, locale, approved);
  });
  return areaKeys.map(area => {
    const [actionKey, watchKey] = practical[area];
    const action = c[actionKey];
    const sections = readings.map(rows => rows.find(row => row.area === area)!);
    const { lines, watch } = sections[0];
    const overview = lines[0] ?? watch ?? action;
    return {
      ...meta,
      kind: area,
      reason: null,
      feed: {
        overview,
        supports: sections.flatMap(row => row.lines).find(line => line !== overview) ?? action,
        watch: watch ?? c[watchKey],
        chapter: chapter && {
          start: chapter.start, end: chapter.end,
          text: plainLines([chapter.text, watch ?? lines[0]], locale).slice(0, 2).join(' ') || action,
        },
        windows: windows.map(({ startUtc, endUtc, text }, index) => {
          const bounded = sections[index];
          const shift = shifts.find(row => row.atUtc === startUtc);
          return {
            startUtc, endUtc,
            text: bounded.lines[0] ?? bounded.watch ?? plainLines([shift?.text, text], locale)[0] ?? action,
          };
        }),
        actions: [action, c[watchKey]],
      },
    };
  });
}

async function buildNumbers(profile: HomeProfile, options: Options) {
  const { meta, locale } = inputs(profile, options);
  if (!options.numerologyEnabled) return { ...meta, kind: 'numerology' as const, reason: 'flag' as const, feed: null };
  const birthDate = calendarDate({ instantUtc: profile.birthInstantUtc, timeZone: profile.timeZone });
  const facts = numerology.computeFacts({ birthDate, system: 'pythagorean' });
  const feed = (['life-path', 'birthday'] as const).map(key => {
    const metric = facts.admin.metrics[key];
    const approved = new Set(metric.ruleIds.filter(id => options.environment === 'test' || options.approvedRules.has(id)));
    const copy = projectNumerology(facts, locale, approved);
    return { key, value: metric.value, lines: plainLines(copy?.user_text ?? [], locale) };
  });
  let nameNumber: number | null = null;
  try {
    nameNumber = numerologyNameNumber(profile.name);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
  }
  return { ...meta, kind: 'numerology' as const, reason: null, feed, birthDate, nameNumber };
}

async function buildWestern(profile: HomeProfile, options: Options) {
  const { info, meta, locale } = inputs(profile, options);
  const admin = natalChart(await getSwissEphemeris(), info.natal);
  const feed = (['sun', 'moon', 'ascendant'] as const).map(key => {
    const sign = key === 'ascendant' ? admin.asc?.sign : admin.positions[key].sign;
    const id = 'western.natal.' + key + '-' + sign;
    const approved = new Set(sign && (options.environment === 'test' || options.approvedRules.has(id)) ? [id] : []);
    const copy = projectWestern({ admin }, locale, approved);
    return {
      key, value: sign ? glossaryTerm(sign, locale) ?? null : null,
      lines: plainLines(copy?.user_text ?? [], locale),
    };
  });
  return { ...meta, kind: 'western' as const, reason: null, feed };
}

const cache = new Map<string, Promise<unknown>>();
function cached<T>(key: string, build: () => Promise<T>): Promise<T> {
  const existing = cache.get(key) as Promise<T> | undefined;
  if (existing) return existing;
  if (cache.size >= 128) cache.delete(cache.keys().next().value!);
  const pending = build().catch(error => {
    if (cache.get(key) === pending) cache.delete(key);
    throw error;
  });
  cache.set(key, pending);
  return pending;
}

export async function buildAreaReport(profile: HomeProfile, kind: ReportKind, options: Options) {
  const { meta } = inputs(profile, options);
  const key = JSON.stringify([
    profile.id, profile.birthInstantUtc, profile.timePrecision, profile.latitude, profile.longitude,
    meta.timeZone, meta.localDate, options.locale, options.environment, [...options.approvedRules].sort(),
  ]);
  if (kind === 'numerology') {
    if (!options.numerologyEnabled) return buildNumbers(profile, options);
    return cached(JSON.stringify([key, kind, profile.name]), () => buildNumbers(profile, options));
  }
  if (kind === 'western') return cached(key + kind, () => buildWestern(profile, options));
  if (!options.enabled || profile.timePrecision === 'unknown') {
    return { ...meta, kind, reason: profile.timePrecision === 'unknown' ? 'time' as const : 'flag' as const, feed: null };
  }
  const areas = await cached(key + 'vedic', () => buildAreas(profile, options));
  return areas.find(row => row.kind === kind)!;
}

export type AreaReportDTO = Awaited<ReturnType<typeof buildAreaReport>>;

export async function prepareReport(
  db: PoolClient, environment: string, route: string, url: URL, profile: HomeProfile, options: Options,
) {
  if (route === 'year-ahead') return { answer: () => buildYearAhead(profile, 2027, options) };
  const kind = route === 'report-area' ? reportKind(url.searchParams.get('area')) : null;
  const numerologyEnabled = (kind === 'numerology' || route === 'reports')
    && (await db.query("SELECT value FROM feature_flags WHERE environment=$1 AND key='module.numerology'", [environment])).rows[0]?.value === true;
  const settings = { ...options, numerologyEnabled };
  return {
    numerologyEnabled,
    answer: kind ? () => buildAreaReport(profile, kind, settings) : () => buildReportsHub(profile, settings),
  };
}
