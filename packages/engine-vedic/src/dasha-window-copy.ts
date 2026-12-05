import { kbJson } from '@bhava360/core/kb-json';
import { calendarDate } from '@bhava360/core';
import type { DashaWindowResult } from './dasha-window';

export function projectVedicDashaWindow(
  result: DashaWindowResult,
  locale: 'en' | 'kn' | 'hi',
  approved: ReadonlySet<string>,
) {
  const areas = new Set<string>(),
    user_text: string[] = [];
  if (
    !['en', 'kn', 'hi'].includes(locale) ||
    !approved.size ||
    !result.periods.length
  )
    return { areas: [], user_text };
  const rules = kbJson('admin/vedic').rules,
    readings = kbJson('public/vedic').readings;
  const messages = kbJson('public/locales/' + locale).messages;
  const labels =
    kbJson('admin/catalog').resources['life-areas/catalog.yaml'].areas;
  for (const p of result.periods) {
    const slug =
      p.level === 'maha'
        ? p.lord + '-maha'
        : p.level === 'antar'
          ? p.maha + '-' + p.lord + '-antar'
          : 'pratyantar-' + p.lord;
    const id = 'vedic.dashas-vimshottari.' + slug;
    if (!approved.has(id)) continue;
    const text = messages[readings[rules[id]?.public_key]?.user_text];
    if (typeof text !== 'string') continue;
    const label = (stamp: typeof p.startUtc) =>
      typeof stamp === 'string'
        ? calendarDate({
            instantUtc: stamp,
            timeZone: result.window.viewerTimeZone,
          })
        : stamp?.month;
    const start = label(p.startUtc),
      end = label(p.endUtc);
    // A partial interval must not read as a single-day prediction.
    const dates =
      start === end ? (start ?? '') : (start ?? '…') + ' – ' + (end ?? '…');
    user_text.push(dates ? dates + ' · ' + text : text);
    for (const key of result.focus[p.lord]?.areas ?? []) {
      const name = labels[key]?.[locale];
      if (typeof name === 'string') areas.add(name);
    }
  }
  return { areas: [...areas], user_text };
}
