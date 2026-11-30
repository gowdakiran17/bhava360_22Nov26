import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import {
  projectPeriod,
  type ComposePeriodInput,
  type PeriodKind,
} from '../packages/interpretation/src';
import { makeHarness } from '../tests/period/harness';
import { dates, profiles, tierCAsha, zones } from '../tests/period/fixtures';

export const locales = ['en', 'kn', 'hi'] as const;
export type Locale = (typeof locales)[number];
export const root = fileURLToPath(new URL('../', import.meta.url));
export const isEntry = (url: string) =>
  !!process.argv[1] && resolve(process.argv[1]) === fileURLToPath(url);
type Rendered = ReturnType<
  ReturnType<Awaited<ReturnType<typeof makeHarness>>>['render']
>;
export type Evidence = Rendered['admin']['evidence'][string];
export type Line = { path: string; text: string; evidence: Evidence };
export type View = {
  name: string;
  date: string;
  period: PeriodKind;
  locale: Locale;
  lines: Line[];
};

// Walk the consumer allowlist only. Join to server evidence after extracting the visible copy.
function linesOf(reading: Rendered): Line[] {
  const lines: Line[] = [];
  function walk(value: unknown, path: string) {
    if (typeof value === 'string') {
      if (path === 'period' || path === 'localDate') return;
      let key = path
        .replace(/^chapter\.line\./, 'chapter.')
        .replace(/^bestDaysLine\./, 'bestDays.');
      while (key && !reading.admin.evidence[key])
        key = key.includes('.') ? key.slice(0, key.lastIndexOf('.')) : '';
      if (!key) throw new Error('Missing evidence for projected ' + path);
      lines.push({ path, text: value, evidence: reading.admin.evidence[key] });
    } else if (value && typeof value === 'object') {
      for (const [k, v] of Object.entries(value))
        walk(v, path ? path + '.' + k : k);
    }
  }
  walk(projectPeriod(reading), '');
  return lines;
}
export async function* views(mode: 'pack' | 'sweep'): AsyncGenerator<View> {
  const read = await makeHarness();
  const first = new Date(dates[0] + 'T00:00:00Z');
  first.setUTCDate(first.getUTCDate() + ((8 - first.getUTCDay()) % 7));
  const week = Array.from({ length: 7 }, (_, i) =>
    new Date(first.getTime() + i * 86400000).toISOString().slice(0, 10),
  );
  const schedule =
    mode === 'pack'
      ? [
          ...week.map((date) => ({ date, period: 'day' as const })),
          { date: week[0], period: 'week' as const },
          { date: week[0], period: 'month' as const },
        ]
      : dates.flatMap((date) =>
          (['day', 'week', 'month'] as const).map((period) => ({
            date,
            period,
          })),
        );
  for (const p of mode === 'pack' ? profiles : [...profiles, tierCAsha]) {
    const history: Record<Locale, ComposePeriodInput['history'][number][]> = {
      en: [],
      kn: [],
      hi: [],
    };
    for (const { date, period } of schedule) {
      const sample = read(p, date, period, zones[0]);
      for (const locale of locales) {
        const useHistory = mode === 'pack' && period === 'day';
        const reading = sample.render(
          locale,
          useHistory ? history[locale] : [],
        );
        const lines = linesOf(reading);
        if (useHistory) {
          for (const {path,text,evidence} of lines) {
            if (!path.endsWith('.text')) continue;
            const {messageKey,variant,localDate} = evidence;
            history[locale].push({messageKey,variant,localDate,text});
          }
        }
        yield {
          name: p === tierCAsha ? 'Asha (Tier C)' : p.name,
          date,
          period,
          locale,
          lines,
        };
      }
    }
  }
}
