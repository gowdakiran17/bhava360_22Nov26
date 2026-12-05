import { calendarWindow, resolveBirth, startOfCivilDay } from '@bhava360/core';
import { kbJson } from '@bhava360/core/kb-json';
import { projectMuhurta } from '@bhava360/engine-vedic';
import { label } from '@bhava360/interpretation';
import type { Locale } from '@bhava360/i18n';
import { invalid } from './common';
import { factsCache } from './facts-cache';
import type { HomeProfile } from './home';
import { planningEngine, planningMeta } from './planning-calendar';

type Engine = Awaited<ReturnType<typeof planningEngine>>;
const yogaMonths = factsCache<ReturnType<Engine['computeElectionYogas']>>(72);
const travelDays = factsCache<ReturnType<Engine['computeMuhurta']>>(84);

function addDays(date: string, days: number) {
  const value = new Date(date + 'T00:00:00Z');
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export async function buildPanchangPlus(
  profile: HomeProfile, view: string | null, locale: Locale, approved: ReadonlySet<string>,
  enabled: boolean, environment: string, pin: string | null, now: Date, from: string | null = null,
) {
  if (view !== 'travel' && view !== 'yogas') return invalid();
  const meta = planningMeta(profile, environment, pin, now);
  const { profileId, localDate, timeZone, city } = meta;
  const { latitude, longitude, birthInstantUtc, timePrecision } = profile;
  const place = { timeZone, latitude, longitude };
  if (!enabled) return { ...meta, feed: null };
  const engine = await planningEngine();
  if (view === 'yogas') {
    const until = addDays(localDate, 30);
    const months = [...new Set(Array.from({ length: 30 }, (_, i) => addDays(localDate, i).slice(0, 7)))];
    const lists = await Promise.all(months.map(month =>
      yogaMonths([profileId, place, month], () => {
        const first = month + '-01';
        const { localEnd } = calendarWindow(first, 'month', 'UTC');
        const result: ReturnType<Engine['computeElectionYogas']> = [];
        for (let day = first; day <= localEnd; day = addDays(day, 1)) {
          let instantUtc: string;
          try {
            instantUtc = resolveBirth(day, '12:00', timeZone, 'earlier');
          } catch {
            continue;
          }
          result.push(...engine.computeElectionYogas({ ...place, instantUtc }));
        }
        return result;
      }),
    ));
    return { ...meta, feed: { view: 'yogas' as const, yogas: lists.flat().filter(row => localDate <= row.date && row.date < until &&
      (pin !== null || Date.parse(row.endUtc) > now.getTime())) } };
  }
  const week = Array.from({ length: 7 }, (_, i) => addDays(localDate, i));
  const offset = week.indexOf(from ?? localDate);
  if (offset < 0) return invalid();
  const dates = week.slice(offset, offset + 2);
  const directions = kbJson('admin/vedic').resources['vedic/panchang/election-yogas.yaml'].disha_shoola as Record<string, string>;
  const natal = { ...place, birthInstantUtc, timePrecision, chartId: profileId };
  const supportive = label('tone/Supportive', locale);
  const care = label('tone/Take care', locale);
  const days = [];
  const weekday = new Intl.DateTimeFormat('en', { weekday: 'long', timeZone: 'UTC' });
  for (const date of timePrecision === 'unknown' ? [] : dates) {
    const startUtc = startOfCivilDay(date, timeZone);
    const endUtc = startOfCivilDay(addDays(date, 1), timeZone);
    const result = await travelDays([natal, date], () => engine.computeMuhurta({
      ...place, city, activity: 'travel', startUtc, endUtc, participants: [natal],
    }));
    const windows = [...projectMuhurta(result, approved, locale)
      .filter(window => pin || Date.parse(window.endLocal) > now.getTime())
      .map(window => ({
        startUtc: new Date(window.startLocal).toISOString(), endUtc: new Date(window.endLocal).toISOString(),
        tone: window.localized_tone === supportive ? 'supportive' as const
          : window.localized_tone === care ? 'pause' as const : 'steady' as const,
      })), ...result.admin.windows
        .filter(window => window.status === 'excluded' && (pin || Date.parse(window.endUtc) > now.getTime()))
        .map(({ startUtc, endUtc }) => ({ startUtc, endUtc, tone: 'pause' as const }))]
      .sort((a, b) => Date.parse(a.startUtc) - Date.parse(b.startUtc));
    const joined: typeof windows = [];
    for (const window of windows) {
      if (window.tone === 'steady') continue;
      const previous = joined.at(-1);
      if (previous?.tone === window.tone && previous.endUtc === window.startUtc) previous.endUtc = window.endUtc;
      else joined.push(window);
    }
    days.push({ date, windows: joined, direction: directions[weekday.format(new Date(date + 'T12:00:00Z')).toLowerCase()] });
  }
  return { ...meta, feed: {
    view: 'travel' as const, days, hasBirthTime: timePrecision !== 'unknown',
    next: timePrecision === 'unknown' ? null : week[offset + 2] ?? null,
  } };
}

export type PanchangPlusDTO = Awaited<ReturnType<typeof buildPanchangPlus>>;
