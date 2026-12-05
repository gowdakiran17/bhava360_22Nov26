import { birthEpoch, utcAtJulianDay, type EphemerisPort } from '@bhava360/core';
import type { Catalogue } from './catalogue';
import { birthWindow, type BirthDashaInput } from './dasha-common';
import { rawContributors } from './ashtakavarga';
import {
  bodies,
  distance,
  mod,
  resource,
  rule,
  type Profile,
} from './strength-chart';
import { transitWindows, dated, motion, type Graha } from './transit-windows';

export interface GocharaInput extends BirthDashaInput {
  latitude: number;
  longitude: number;
  startUtc: string;
  endUtc: string;
  /** Restrict returned mover rows; Saturn phases and reference chart are unchanged. */
  movers?: readonly Graha[];
  /** Use only the requested range when callers need ingresses rather than complete episodes. */
  scope?: 'window';
  /** Same-instant occupancy and kakshya snapshot; defaults to startUtc. */
  atUtc?: string;
  vedha?: 'forward' | 'vipareeta-vedha';
  bav?: Profile['bav'];
  saturn?: 'sign-ingress-v1' | 'kantaka-kendras' | 'saturn-degree-phase';
}
const sign = (deg: number) => Math.floor(deg / 30);
const jd = (utc: string) => birthEpoch(utc, 'UTC', 'known').jdUt;

export function transitBindus(
  bav: Parameters<typeof rawContributors>[0] & {
    transit_bands: Record<string, number[]>;
  },
  kakshya: { lords: string[]; width_arcminutes: number },
  body: Graha,
  bavProfile: Parameters<typeof rawContributors>[2],
  natalSigns: Record<string, number>,
  longitude: number,
) {
  const s = sign(longitude);
  const contributors = rawContributors(bav, body, bavProfile, natalSigns, s);
  const bindus = contributors.length;
  const band = Object.entries(
    bav.transit_bands as Record<string, number[]>,
  ).find(([, [lo, hi]]) => lo <= bindus && bindus <= hi)![0];
  const index = Math.floor(
    ((longitude - s * 30) * 60) / kakshya.width_arcminutes,
  );
  const lord: string = kakshya.lords[index];
  return {
    bindus,
    band,
    index,
    lord,
    contributorBit: contributors.includes(lord),
  };
}

export function vedhaAt(
  kb: Catalogue,
  body: Graha,
  houses: Record<Graha, number>,
  reverse: boolean,
) {
  const table = resource(kb, 'transits/vedha');
  const pairs: Record<string, number> = table.support_to_obstruction[body];
  if (!pairs) return null;
  const pairedHouse = reverse
    ? Number(Object.keys(pairs).find((key) => pairs[key] === houses[body]))
    : pairs[houses[body]];
  if (!pairedHouse) return null;
  const occupants = (table.eligible_blockers as Graha[]).filter(
    (other) =>
      other !== body &&
      houses[other] === pairedHouse &&
      !table.mutual_exemptions.some(
        (pair: string[]) => pair.includes(body) && pair.includes(other),
      ),
  );
  return {
    ...(reverse ? { rule: table.reverse_variant.rule_id as string } : {}),
    pairedHouse,
    occupants,
    blocked: !reverse && occupants.length > 0,
    relieved: reverse && occupants.length > 0,
  };
}

function saturnPhases(
  port: EphemerisPort,
  kb: Catalogue,
  start: number,
  end: number,
  moon: number,
  variant: NonNullable<GocharaInput['saturn']>,
) {
  const policy = resource(kb, 'transits/evidence');
  const degree = variant === policy.phase_variants.degree_variant_id;
  const origin = degree ? moon - 45 : 0;
  const formation = rule(kb, 'doshas.sade-sati').conditions.all[0]
    .value as number[];
  const risingCell = degree ? 0 : mod(sign(moon) + formation[0] - 1, 12);
  const phases = ['rising', 'middle', 'closing'] as const;
  function dhaiyaPhase(house: number) {
    if (policy.phases.ardhashtama.includes(house)) return 'ardhashtama';
    if (policy.phases['ashtama-shani'].includes(house)) return 'ashtama';
    return null;
  }
  // A complete three-sign episode is shorter than ten years, even with returns.
  const padding = 3653;
  const windows = transitWindows(
    port,
    'saturn',
    start - padding,
    end + padding,
    origin,
  );
  const episodes = new Map<number, { start: number; end: number }>();
  const segments = [];
  for (const w of windows) {
    const offset = mod(w.cell - risingCell, 12);
    const house = distance(mod(w.cell, 12), sign(moon));
    const phase = phases[degree ? offset : formation.indexOf(house)] ?? null;
    if (phase) {
      const cycle = Math.floor((w.cell - risingCell) / 12);
      episodes.set(cycle, {
        start: episodes.get(cycle)?.start ?? w.start,
        end: w.end,
      });
    }
    if (w.start >= end || w.end <= start) continue;
    const dhaiya = degree ? null : dhaiyaPhase(house);
    const kantaka =
      variant === policy.phase_variants.kantaka_variant_id &&
      policy.phase_variants.kantaka.moon_distances.includes(house);
    if (phase || dhaiya || kantaka)
      segments.push({ ...dated(w), phase, dhaiya, kantaka });
  }
  if (degree) {
    // Dhaiya keeps its Moon-sign boundaries even under degree-based Sade Sati.
    for (const w of transitWindows(
      port,
      'saturn',
      start - padding,
      end + padding,
    )) {
      const house = distance(mod(w.cell, 12), sign(moon));
      if (w.start >= end || w.end <= start) continue;
      const dhaiya = dhaiyaPhase(house);
      if (dhaiya)
        segments.push({ ...dated(w), phase: null, dhaiya, kantaka: false });
    }
    segments.sort((a, b) => jd(a.startUtc) - jd(b.startUtc));
  }
  return {
    ...(degree
      ? { rule: policy.phase_variants.degree_rule as string }
      : variant === policy.phase_variants.kantaka_variant_id
        ? { rule: policy.phase_variants.kantaka_rule as string }
        : {}),
    segments,
    episodes: [...episodes.values()]
      .filter((e) => e.start < end && e.end > start)
      .map((e) => ({
        startUtc: utcAtJulianDay(e.start),
        endUtc: utcAtJulianDay(e.end),
      })),
  };
}

// Include the previous visit when a request begins in the middle of a retrograde loop.
// Five years covers a full Saturn sign passage and its surrounding stations.
function snapshotWindows(
  port: EphemerisPort,
  body: Graha,
  start: number,
  end: number,
) {
  const lookback = ['sun', 'moon', 'rahu', 'ketu'].includes(body)
    ? 0
    : body === 'saturn'
      ? 1827
      : 731;
  return transitWindows(port, body, start - lookback, end)
    .filter((w) => w.end > start)
    .map((w) => ({ ...w, start: Math.max(w.start, start) }));
}

export function computeGochara(
  port: EphemerisPort,
  kb: Catalogue,
  input: GocharaInput,
) {
  const start = jd(input.startUtc),
    end = jd(input.endUtc),
    at = jd(input.atUtc ?? input.startUtc);
  if (!(start <= at && at < end))
    throw new RangeError('Snapshot must lie inside the UTC range');
  const { bounds, epoch } = birthWindow(input);
  const natal: Record<string, number> = {};
  const stable = new Set<string>();
  for (const g of bodies) {
    natal[g] = motion(port, epoch.jdUt, g).longitude;
    if (
      bounds.every((t) => sign(motion(port, t, g).longitude) === sign(natal[g]))
    )
      stable.add(g);
  }
  if (input.timePrecision !== 'unknown' && input.timePrecision !== '±1 h') {
    const asc = (t: number) =>
      port.ascendant(t, input.latitude, input.longitude, 'lahiri');
    natal.lagna = asc(epoch.jdUt);
    if (bounds.every((t) => sign(asc(t)) === sign(natal.lagna)))
      stable.add('lagna');
  }
  const bav = resource(kb, 'strength/ashtakavarga/bindu');
  const kakshya = rule(kb, 'strength-ashtakavarga.kakshya').calculation;
  const bavProfile = input.bav ?? bav.profile;
  const vedha = input.vedha ?? 'forward';
  const saturn = input.saturn ?? 'sign-ingress-v1';
  const positions = Object.fromEntries(
    bodies.map((g) => [g, motion(port, at, g).longitude]),
  ) as Record<Graha, number>;
  const houses = Object.fromEntries(
    bodies.map((g) => [g, distance(sign(positions[g]), sign(natal.moon))]),
  ) as Record<Graha, number>;
  const relative = (s: number, ref: string) =>
    stable.has(ref) ? distance(s, sign(natal[ref])) : null;
  const natalSigns = Object.fromEntries(
    Object.entries(natal).map(([g, l]) => [g, sign(l)]),
  );
  const rows = (input.movers ?? bodies).map((body) => {
    const longitude = positions[body],
      s = sign(longitude);

    let support = null;
    if (
      bav.offsets[body] &&
      bav.contributors.every((p: string) => stable.has(p))
    ) {
      support = transitBindus(
        bav,
        kakshya,
        body,
        bavProfile,
        natalSigns,
        longitude,
      );
    }
    const windows = input.scope === 'window'
      ? transitWindows(port, body, start, end)
      : snapshotWindows(port, body, start, end);
    return {
      body,
      longitude,
      moonHouse: relative(s, 'moon'),
      lagnaHouse: relative(s, 'lagna'),
      support,
      vedha: stable.has('moon')
        ? vedhaAt(kb, body, houses, vedha === 'vipareeta-vedha')
        : null,
      windows: windows.map((w) => {
        const s = mod(w.cell, 12);
        return {
          ...dated(w),
          sign: s + 1,
          moonHouse: relative(s, 'moon'),
          lagnaHouse: relative(s, 'lagna'),
        };
      }),
    };
  });
  return {
    admin: {
      atUtc: utcAtJulianDay(at),
      rows,
      saturn: input.scope !== 'window' && stable.has('moon')
        ? saturnPhases(port, kb, start, end, natal.moon, saturn)
        : null,
      convention: {
        profile: 'vedic-lahiri-v1',
        nodeType: 'mean',
        vedhaProfile: resource(kb, 'transits/vedha').profile as string,
        vedhaVariant: vedha,
        bavProfile: bavProfile as Profile['bav'],
        saturnProfile: saturn,
      },
    },
  };
}
