import { utcNanoseconds, type EphemerisPort } from '@bhava360/core';
import type { Catalogue } from './catalogue';
import { mod, resource } from './strength-chart';
import { daylightWindows, interval } from './panchang-day';
import { firstCrossing } from './lunar-calendar';
import { limbInterval } from './panchang';
import { motion, transitWindows } from './transit-windows';

type Range = ReturnType<typeof interval>;
type NamedRange = Range & { kind: string; yamaganda?: Range };
export interface DailyTimingPolicy {
  best_time: { candidates: string[]; minimum_minutes: number };
  activities: {
    eligible: string[];
    focus: Record<string, string>;
    tithi: Record<string, string>;
    limits: { good: number; easy: number };
  };
}

// All ranges are half-open. Keep both sides of an exclusion for subsequent cuts.
export function selectBestTime(
  candidates: NamedRange[],
  exclusions: Range[],
  policy: DailyTimingPolicy['best_time'],
  selectedKind?: (kind: string) => void,
) {
  const duration = (r: Range) =>
    utcNanoseconds(r.endUtc) - utcNanoseconds(r.startUtc);
  for (const kind of policy.candidates) {
    let pieces: Range[] = candidates
      .filter((c) => c.kind === kind)
      .map(({ startUtc, endUtc }) => ({ startUtc, endUtc }));
    for (const block of exclusions) {
      const left = utcNanoseconds(block.startUtc),
        right = utcNanoseconds(block.endUtc);
      pieces = pieces.flatMap((r) => {
        const a = utcNanoseconds(r.startUtc),
          b = utcNanoseconds(r.endUtc);
        if (b <= left || right <= a) return [r];
        const rest: Range[] = [];
        if (a < left) rest.push({ ...r, endUtc: block.startUtc });
        if (right < b) rest.push({ ...r, startUtc: block.endUtc });
        return rest;
      });
    }
    let best: Range | null = null;
    for (const r of pieces) {
      const length = duration(r);
      if (length < BigInt(policy.minimum_minutes) * 60_000_000_000n) continue;
      if (
        !best ||
        length > duration(best) ||
        (length === duration(best) &&
          utcNanoseconds(r.startUtc) < utcNanoseconds(best.startUtc))
      )
        best = r;
    }
    if (best) {
      selectedKind?.(kind);
      return best;
    }
  }
  return null;
}

export function displayWindows(ranges: NamedRange[], bounds: Range) {
  const sorted = [...ranges].sort((a, b) =>
    a.startUtc.localeCompare(b.startUtc),
  );
  const merged: NamedRange[] = [];
  for (const r of sorted) {
    const prior = merged.at(-1);
    if (prior && utcNanoseconds(r.startUtc) <= utcNanoseconds(prior.endUtc)) {
      if (utcNanoseconds(r.endUtc) > utcNanoseconds(prior.endUtc))
        prior.endUtc = r.endUtc;
      prior.kind = [...new Set([...prior.kind.split('+'), r.kind])]
        .sort()
        .join('+');
    } else merged.push({ ...r });
  }
  return merged.flatMap((r) => {
    const startUtc =
      utcNanoseconds(r.startUtc) < utcNanoseconds(bounds.startUtc)
        ? bounds.startUtc
        : r.startUtc;
    const endUtc =
      utcNanoseconds(r.endUtc) > utcNanoseconds(bounds.endUtc)
        ? bounds.endUtc
        : r.endUtc;
    return utcNanoseconds(startUtc) < utcNanoseconds(endUtc)
      ? [{ ...r, startUtc, endUtc }]
      : [];
  });
}
export function dailyWindows(
  port: EphemerisPort,
  kb: Catalogue,
  policy: DailyTimingPolicy,
  day: { start: number; end: number; weekday: number },
  rise: number | null,
  set: number | null,
  selectedKind?: (kind: string) => void,
) {
  const avoidWindows: NamedRange[] = [],
    candidates: NamedRange[] = [];
  if (
    rise !== null &&
    set !== null &&
    day.start <= rise &&
    rise < set &&
    set <= day.end
  ) {
    const w = daylightWindows(
      rise,
      set,
      day.weekday,
      resource(kb, 'panchang/day-night'),
      resource(kb, 'panchang/limbs').day_eighths_sunday_first,
      resource(kb, 'panchang/limb-tables').vara,
    );
    avoidWindows.push(
      { kind: 'rahu', ...w.rahuKaal },
      { kind: 'yama', ...w.yamaganda },
      { kind: 'gulika', ...w.gulika },
    );
    if (day.weekday !== 3) candidates.push({ kind: 'abhijit', ...w.abhijit });
    for (const { label, ...range } of w.choghadiya)
      candidates.push({ kind: label, ...range });
    for (const { lord, ...range } of w.hora)
      if (['jupiter', 'venus', 'mercury', 'moon'].includes(lord))
        candidates.push({ kind: 'supportive-hora', ...range });
  }
  const phase = (t: number) =>
    mod(motion(port, t, 'moon').longitude - motion(port, t, 'sun').longitude);
  for (let cursor = day.start; cursor < day.end; ) {
    const k = limbInterval(cursor, phase, kb.widths.karana);
    if (k.end <= cursor) throw new RangeError('Non-advancing karana interval');
    const name =
      kb.tables.karana.fixed[k.index] ??
      kb.tables.karana.movable[(k.index - 1) % 7];
    if (name === 'vishti')
      avoidWindows.push({
        kind: name,
        ...interval(cursor, Math.min(day.end, k.end)),
      });
    cursor = k.end;
  }
  const daylight = interval(rise ?? day.start, set ?? day.end);
  const merged = displayWindows(avoidWindows, daylight);
  const yama = avoidWindows.find((w) => w.kind === 'yama');
  // Preserve the exact daylight eighth inside a longer combined exclusion.
  if (yama) {
    const outer = merged.find((w) => w.kind.split('+').includes('yama'));
    if (
      outer &&
      (outer.startUtc !== yama.startUtc || outer.endUtc !== yama.endUtc)
    )
      outer.yamaganda = { startUtc: yama.startUtc, endUtc: yama.endUtc };
  }
  return {
    bestTime: selectBestTime(
      candidates,
      avoidWindows,
      policy.best_time,
      selectedKind,
    ),
    avoidWindows: merged,
  };
}

export function dailyActivities(
  kb: Catalogue,
  choices: DailyTimingPolicy['activities'],
  tithiClass: string,
  s: {
    moonStar: number;
    antarFocus: { areas: string[] } | null;
    chandrashtama: boolean;
    tara: number | null;
    taraDirection: string | null;
  },
) {
  const factors = resource(kb, 'muhurta/activity-factors');
  const star = kb.nakshatras[s.moonStar - 1].id.split('.').pop()!;
  const group = Object.entries(
    factors.nakshatra_groups as Record<string, string[]>,
  ).find(([, stars]) => stars.includes(star))?.[0];
  const matched = new Set(
    [
      ...(s.antarFocus?.areas ?? []).map((a) => choices.focus[a]),
      ...choices.eligible.filter(
        (a) => group && factors.activity_preferences[a].includes(group),
      ),
      choices.tithi[tithiClass],
    ].filter((a) => choices.eligible.includes(a)),
  );
  const defer =
    s.chandrashtama ||
    s.tara === 1 ||
    s.taraDirection === 'caution' ||
    tithiClass === 'Rikta';
  const easy = defer
    ? ['starting-work', 'travel']
        .filter((a) => matched.has(a))
        .slice(0, choices.limits.easy)
    : [];
  return {
    good: [...matched]
      .filter((a) => !easy.includes(a))
      .slice(0, choices.limits.good),
    easy,
  };
}

export function hasFastChange(port: EphemerisPort, start: number, end: number) {
  // Start just before midnight to include events exactly at the opening boundary.
  const prior = start - 1 / 86400;
  return (['sun', 'mercury', 'venus', 'mars'] as const).some((body) => {
    if (
      transitWindows(port, body, prior, end)
        .slice(1)
        .some((w) => w.start >= start)
    )
      return true;
    // Each fast body can have at most one station in a civil day.
    const retrograde = (t: number) => motion(port, t, body).speed < 0;
    const final = retrograde(end);
    if (retrograde(prior) === final) return false;
    const station = firstCrossing(prior, end, (t) => retrograde(t) === final);
    return start <= station && station < end;
  });
}
