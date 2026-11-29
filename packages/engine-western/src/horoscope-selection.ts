import { localScheduleTime } from '@bhava360/core';
import type { Item, HoroscopeInput } from './horoscope';
import type { monthFacts } from './horoscope-month';
import {
  method,
  personalPlanets,
  type Aspect,
  type Planet,
  type Point,
} from './method';

const primary: Point[] = ['sun', 'moon', 'asc', 'mc'];
const outer: Point[] = ['uranus', 'neptune', 'pluto'];
const speedOrder: Planet[] = [
  'pluto',
  'neptune',
  'uranus',
  'saturn',
  'jupiter',
  'mars',
  'sun',
  'venus',
  'mercury',
  'moon',
];
export const selectionDefaults = {
  chartRuler: 'classical-domicile-of-proven-rising-sign',
  targetRank: 'luminaries-angles-chart-ruler/personal/social/outer',
  moverOrder: speedOrder,
  caps: { day: 2, week: 3, month: 3 },
  tone: 'headline-direction-with-personal-target-and-hard-contact-guards',
} as const;
type Period = HoroscopeInput['period'];
type Month = ReturnType<typeof monthFacts>;
export interface SelectionLine {
  mover: Planet;
  target: Point;
  aspect: Aspect | 'return';
  readingId: string;
  exact: boolean;
  dates: string[];
  occurrences: Item['occurrences'];
  periods?: { start: string; peaks: string[]; end: string }[];
}
function tier(p: Point, ruler: Planet | null) {
  if (primary.includes(p) || p === ruler) return 0;
  if (['mercury', 'venus', 'mars'].includes(p)) return 1;
  return outer.includes(p) ? 3 : 2;
}
export function headlineTone(
  line: SelectionLine,
  direction = method().rules[line.readingId]?.rule.evidence.direction,
) {
  const hard =
    ['saturn', 'uranus', 'neptune', 'pluto'].includes(line.mover) &&
    primary.includes(line.target) &&
    ['square', 'opposition', 'conjunction'].includes(line.aspect);
  if (direction === 'support' && !hard) return 'Supportive';
  if (
    direction === 'caution' &&
    (primary.includes(line.target) ||
      personalPlanets.some((p) => p === line.target))
  )
    return 'Take care';
  return 'Steady';
}

export function rankLines(
  candidates: SelectionLine[],
  period: Period,
  ruler: Planet | null,
) {
  const id = (l: SelectionLine) =>
    [l.readingId, l.mover, l.target, l.aspect].join('/');
  const ordered = candidates
    .filter(
      (line) =>
        !(
          method().periodMovers.month.includes(line.mover) &&
          outer.includes(line.target)
        ),
    )
    .sort(
      (a, b) =>
        tier(a.target, ruler) - tier(b.target, ruler) ||
        speedOrder.indexOf(a.mover) - speedOrder.indexOf(b.mover) ||
        Number(b.exact) - Number(a.exact) ||
        id(a).localeCompare(id(b)),
    );
  const lines: SelectionLine[] = [],
    alsoPassing: SelectionLine[] = [];
  const seen = new Set<Point>();
  for (const line of ordered) {
    if (
      lines.length === selectionDefaults.caps[period] ||
      seen.has(line.target)
    )
      alsoPassing.push(line);
    else {
      lines.push(line);
      seen.add(line.target);
    }
  }
  return {
    lines,
    alsoPassing,
    tone: lines.length ? headlineTone(lines[0]) : null,
  };
}

export function selectHoroscope(
  items: Item[],
  month: Month | undefined,
  period: Period,
  ruler: Planet | null,
  zone: string,
) {
  const candidates: SelectionLine[] = [];
  const returns = new Set(
    items.filter((i) => i.kind === 'return').map((i) => i.mover),
  );
  if (month?.returnTheme) returns.add('sun');
  for (const item of items) {
    if (item.aspect === 'station') continue;
    if (
      item.aspect === 'conjunction' &&
      item.mover === item.target &&
      returns.has(item.mover)
    )
      continue;
    candidates.push({
      mover: item.mover,
      target: item.target,
      aspect: item.aspect,
      readingId: item.readingId,
      exact: !!item.exactLocal?.length,
      dates: item.windows
        ? item.windows.flatMap((w) =>
            [w.startUtc, w.endUtc].map((t) =>
              localScheduleTime(t, zone).slice(0, 10),
            ),
          )
        : item.dates,
      occurrences: item.occurrences,
    });
  }
  if (month?.returnTheme)
    candidates.push({
      mover: 'sun',
      target: 'sun',
      aspect: 'return',
      readingId: 'western.return-readings.sun-cycle',
      exact: true,
      dates: [month.returnTheme.localDate],
      occurrences: [],
    });
  for (const s of month?.series ?? []) {
    const periods = s.passes.map((p) => ({
      start: p.startLocalDate,
      peaks: p.peakLocalDates,
      end: p.endLocalDate,
    }));
    candidates.push({
      mover: s.mover,
      target: s.target,
      aspect: s.aspect,
      readingId: s.ruleIds[0],
      exact: s.exactUtc.length > 0,
      dates: periods.flatMap((p) => [p.start, ...p.peaks, p.end]),
      periods,
      occurrences: [],
    });
  }
  return rankLines(candidates, period, ruler);
}
