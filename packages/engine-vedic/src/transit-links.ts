import {
  utcAtJulianDay,
  utcNanoseconds,
  type EphemerisPort,
} from '@bhava360/core';
import type { Catalogue } from './catalogue';
import type {
  createVedicDashaWindowEngine,
  StablePeriod,
} from './dasha-window';
import { birthWindow } from './dasha-common';
import { rawContributors } from './ashtakavarga';
import { bodies, defaults, mod, resource, rule } from './strength-chart';
import { motion, transitWindows, type Graha } from './transit-windows';
import type { VedicTransitAreaInput } from './transit-areas';

interface Contact {
  startUtc: string;
  endUtc: string;
  body: Graha;
  target: Graha;
  rule: string;
  tag: 'MODERN/POPULAR';
  reference: 'moon' | 'lagna';
  rank: 'primary' | 'secondary';
}
const day = 86_400_000_000_000n;

// Intersect before applying the duration threshold. Partition coincident levels
// into disjoint intervals so one planet cannot contribute a second contact.
export function intersectDasha(
  contact: Contact,
  periods: readonly StablePeriod[],
) {
  const lo = utcNanoseconds(contact.startUtc),
    hi = utcNanoseconds(contact.endUtc);
  const matches = periods
    .filter((p) => p.lord === contact.target)
    .map((p) => {
      const startUtc =
        utcNanoseconds(p.startUtc) > lo ? p.startUtc : contact.startUtc;
      const endUtc = utcNanoseconds(p.endUtc) < hi ? p.endUtc : contact.endUtc;
      return {
        level: p.level,
        startUtc,
        endUtc,
        start: utcNanoseconds(startUtc),
        end: utcNanoseconds(endUtc),
      };
    })
    .filter((m) => m.end - m.start >= day);
  const edges = new Map<bigint, string>();
  for (const m of matches) {
    edges.set(m.start, m.startUtc);
    edges.set(m.end, m.endUtc);
  }
  const times = [...edges.keys()].sort((a, b) => (a < b ? -1 : 1));
  return times.slice(0, -1).flatMap((at, i) => {
    const levels = matches
      .filter((m) => m.start <= at && at < m.end)
      .map((m) => m.level);
    return levels.length
      ? [
          {
            ...contact,
            startUtc: edges.get(at)!,
            endUtc: edges.get(times[i + 1])!,
            levels,
            rule: 'vedic.transits.over-dasha-lord',
          },
        ]
      : [];
  });
}

interface Kakshya extends Omit<Contact, 'target' | 'tag'> {
  tag: 'CLASSICAL';
  sign: number;
  lord: string;
  contributorMark: boolean;
}
export function transitLinks(
  port: EphemerisPort,
  kb: Catalogue,
  dasha: ReturnType<typeof createVedicDashaWindowEngine>,
  input: VedicTransitAreaInput,
  tier: string,
  natal: Record<string, number>,
  start: number,
  end: number,
) {
  const natalLinks: Contact[] = [],
    kakshya: Kakshya[] = [],
    periods: StablePeriod[] = [];
  const reference =
    natal.moon !== undefined
      ? 'moon'
      : natal.lagna !== undefined
        ? 'lagna'
        : null;
  const rank = reference === 'moon' ? 'primary' : 'secondary';
  if (tier !== 'C' && reference) {
    const signs = { ...natal };
    const {
      bounds: [lo, hi],
    } = birthWindow(input);
    const nodes = transitWindows(port, 'rahu', lo, hi, 0, input.nodeType);
    if (
      nodes.length === 1 &&
      Math.floor(motion(port, hi, 'rahu', input.nodeType).longitude / 30) ===
        nodes[0].cell
    ) {
      signs.rahu = nodes[0].cell;
      signs.ketu = mod(signs.rahu + 6, 12);
    }
    const span = (w: { start: number; end: number }) => ({
      startUtc:
        w.start === start ? input.windowStartUtc : utcAtJulianDay(w.start),
      endUtc: w.end === end ? input.windowEndUtc : utcAtJulianDay(w.end),
    });
    for (const body of bodies) {
      for (const w of transitWindows(
        port,
        body,
        start,
        end,
        0,
        input.nodeType,
      )) {
        for (const target of bodies) {
          if (signs[target] === mod(w.cell, 12))
            natalLinks.push({
              ...span(w),
              body,
              target,
              reference,
              rank,
              rule: 'vedic.transits.over-natal-graha',
              tag: 'MODERN/POPULAR',
            });
        }
      }
    }
    dasha.computeFacts({ ...input, viewerTimeZone: input.timeZone }, (p) =>
      periods.push(p),
    );
    const { lords, width_arcminutes } = rule(
      kb,
      'strength-ashtakavarga.kakshya',
    ).calculation;
    if (width_arcminutes !== 225)
      throw new RangeError('Unsupported kakshya width');
    const table = resource(kb, 'strength/ashtakavarga/bindu');
    for (const body of ['saturn', 'jupiter'] as const) {
      for (const w of transitWindows(
        port,
        body,
        start,
        end,
        0,
        input.nodeType,
        3.75,
      )) {
        const cell = mod(w.cell, 96),
          sign = Math.floor(cell / 8),
          lord: string = lords[cell % 8];
        if (signs[lord] === undefined) continue;
        kakshya.push({
          ...span(w),
          body,
          sign: sign + 1,
          lord,
          reference,
          rank,
          contributorMark: rawContributors(
            table,
            body,
            defaults.bav,
            signs,
            sign,
          ).includes(lord),
          rule: 'vedic.transits.raw-bav-kakshya',
          tag: 'CLASSICAL',
        });
      }
    }
  }
  return {
    natalLinks,
    dashaLinks: natalLinks.flatMap((c) => intersectDasha(c, periods)),
    kakshya,
  };
}
