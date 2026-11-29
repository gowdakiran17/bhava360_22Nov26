import { birthEpoch, utcAtJulianDay, type EphemerisPort } from '@bhava360/core';
import { lunarTimeline } from './dasha-common';
import { angleCuts } from './transit-windows';
import {
  kpMethod,
  judge,
  testimony,
  type KpBody,
  type Placement,
} from './kp-method';

export interface KpHorizon {
  startUtc: string;
  endUtc: string;
}
const jd = (utc: string) => birthEpoch(utc, 'UTC', 'known').jdUt;
export function kpTiming(
  port: EphemerisPort,
  birth: number,
  positions: Record<KpBody, Placement>,
  cusp: Placement,
  group: ReturnType<typeof kpMethod>['groups'][number],
  outcome: ReturnType<typeof judge>,
  chains: ReturnType<typeof testimony>,
  ruling: KpBody[],
  range: KpHorizon,
  yearDays: number,
) {
  const start = jd(range.startUtc),
    end = jd(range.endUtc);
  if (end <= start) throw new RangeError('Empty KP timing horizon');
  const windows: {
    startUtc: string;
    endUtc: string;
    lords: KpBody[];
    rulingMatches: KpBody[];
    body: string;
    target: string;
    outcome: typeof outcome;
  }[] = [];
  if ((outcome !== 'promised' && outcome !== 'mixed') || ruling.length === 0)
    return windows;
  const k = kpMethod(),
    moon = positions.moon,
    first = k.order.indexOf(moon.starLord);
  const elapsed =
    (moon.longitude / k.starWidth - (moon.star - 1)) *
    k.weights[moon.starLord] *
    yearDays;
  const cycle = k.cycle * yearDays,
    origin = birth - elapsed;
  const candidates = new Set(
    k.order.filter((g) =>
      chains[g].houses.some((h) => group.houses.includes(h)),
    ),
  );
  const lastPassage = new Map<string, (typeof windows)[number]>();
  for (
    let base = origin + Math.floor((start - origin) / cycle) * cycle;
    base < end;
    base += cycle
  ) {
    const tree = lunarTimeline(
      base,
      yearDays,
      first,
      k.order,
      k.weights,
      k.cycle,
      2,
    );
    for (const maha of tree)
      for (const antar of maha.children!)
        for (const pd of antar.children!) {
          const from = Math.max(start, jd(pd.startUtc)),
            to = Math.min(end, jd(pd.endUtc));
          const lords = [maha.lord, antar.lord, pd.lord] as KpBody[],
            matches = [...new Set(lords.filter((g) => ruling.includes(g)))];
          if (
            from >= to ||
            !matches.length ||
            !lords.every((g) => candidates.has(g))
          )
            continue;
          const targets = new Map<string, Placement>([
            ['event-cusp', cusp],
            ...lords.map((g) => [g, positions[g]] as const),
          ]);
          for (const body of ['sun', 'moon', 'jupiter'] as const) {
            const at = (t: number) => port.longitude(t, body, 'krishnamurti');
            const cuts = new Set([from, to]),
              edges = [
                ...new Set(
                  [...targets.values()].flatMap((t) => [t.start, t.end % 360]),
                ),
              ];
            angleCuts(
              from,
              to,
              body === 'moon' ? 1 : 3,
              (t) => at(t).longitude,
              edges,
              (t) => cuts.add(t),
              (t) => at(t).speed,
            );
            const sorted = [...cuts].sort((a, b) => a - b);
            for (let i = 1; i < sorted.length; i++) {
              const lo = sorted[i - 1],
                hi = sorted[i],
                deg = at((lo + hi) / 2).longitude;
              for (const [target, p] of targets)
                if (deg >= p.start && deg < p.end) {
                  const key = [pd.startUtc, body, target].join('/'),
                    startUtc = utcAtJulianDay(lo),
                    endUtc = utcAtJulianDay(hi);
                  const previous = lastPassage.get(key);
                  if (previous?.endUtc === startUtc) previous.endUtc = endUtc;
                  else {
                    const passage = {
                      startUtc,
                      endUtc,
                      lords,
                      rulingMatches: matches,
                      body,
                      target,
                      outcome,
                    };
                    windows.push(passage);
                    lastPassage.set(key, passage);
                  }
                }
            }
          }
        }
  }
  return windows.sort(
    (a, b) =>
      b.rulingMatches.length - a.rulingMatches.length ||
      jd(a.startUtc) - jd(b.startUtc),
  );
}
