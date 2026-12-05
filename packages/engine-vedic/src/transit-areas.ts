import {
  birthEpoch,
  utcAtJulianDay,
  utcNanoseconds,
  type EphemerisPort,
} from '@bhava360/core';
import { loadCatalogue, type Catalogue } from './catalogue';
import { createVedicDashaWindowEngine } from './dasha-window';
import { transitLinks } from './transit-links';
import { computeGochara, vedhaAt } from './gochara';
import { transitWindows, type Graha } from './transit-windows';
import { stableNatalSigns } from './vedic-month';
import { commonData, dailyCopy, type VedicTodayInput } from './vedic-today';
import { rawContributors } from './ashtakavarga';
import {
  bodies,
  defaults,
  distance,
  mod,
  planets,
  resource,
  rule,
} from './strength-chart';
import { evaluate, type Facts } from './strength-profiles';

export interface VedicTransitAreaInput
  extends Omit<VedicTodayInput, 'timingCity' | 'localDate'> {
  windowStartUtc: string;
  windowEndUtc: string;
  areas?: readonly string[];
  vedha?: 'forward' | 'vipareeta-vedha';
}
type Reference = 'moon' | 'lagna';
type Tag = 'CLASSICAL' | 'MODERN' | 'MODERN/POPULAR';
type Evidence = { rule: string; tag: Tag };
type Dated<T> = T & { startUtc: string; endUtc: string };

// Coalesce each testimony independently. An unrelated ingress must not end a watch.
function timeline<T extends Evidence>() {
  const rows: Dated<T>[] = [];
  const last = new Map<string, Dated<T>>();
  return {
    rows,
    add(startUtc: string, endUtc: string, value: T) {
      const key = JSON.stringify(value),
        prev = last.get(key);
      if (prev?.endUtc === startUtc) {
        prev.endUtc = endUtc;
        return;
      }
      const row = { ...value, startUtc, endUtc };
      rows.push(row);
      last.set(key, row);
    },
  };
}

function phase(h: number | undefined) {
  switch (h) {
    case 12:
      return 'sade-sati-rising';
    case 1:
      return 'sade-sati-middle';
    case 2:
      return 'sade-sati-closing';
    case 4:
      return 'ardhashtama-shani';
    case 8:
      return 'ashtama-shani';
    case 7:
    case 10:
      return 'kantaka';
    default:
      return null;
  }
}

function binduTable(kb: Catalogue, natal: Record<string, number>) {
  const table = resource(kb, 'strength/ashtakavarga/bindu');
  if (!table.contributors.every((g: string) => natal[g] !== undefined))
    return null;
  return Array.from({ length: 12 }, (_, sign) => {
    const counts = Object.fromEntries(
      planets.map((g) => [
        g,
        rawContributors(table, g, defaults.bav, natal, sign).length,
      ]),
    );
    const bands = Object.entries(table.transit_bands) as [
      string,
      [number, number],
    ][];
    const band = Object.fromEntries(
      planets.map((g) => [
        g,
        bands.find(([, [lo, hi]]) => lo <= counts[g] && counts[g] <= hi)![0],
      ]),
    );
    return {
      counts,
      band,
      sav: Object.values(counts).reduce((a, b) => a + b, 0),
    };
  });
}

interface Chip extends Evidence {
  body: Graha;
  reference: Reference;
  rank: 'primary' | 'secondary';
  house: number;
  moonHouse: number | null;
  targetHouses: number[];
  stance: string | null;
  reasons: string[];
  reliefSources?: Graha[];
  reliefRule?: string;
}
interface Double extends Evidence {
  area: string;
  reference: Reference;
  house: number;
  paceSupported: boolean | null;
}
interface Phase extends Evidence {
  phase: string;
  house: number;
}
function areaRecords(area: string) {
  return {
    area,
    support: timeline<Chip>(),
    challenge: timeline<Chip>(),
    watches: timeline<Chip>(),
  };
}

// Inverting the forward table can give several favourable houses for one obstructed place.
function reliefSources(
  kb: Catalogue,
  body: Graha,
  houses: Record<Graha, number>,
) {
  const policy = resource(kb, 'transits/vedha');
  const paired = Object.entries(policy.support_to_obstruction[body] ?? {})
    .filter(([, h]) => h === houses[body])
    .map(([h]) => Number(h));
  return (policy.eligible_blockers as Graha[]).filter(
    (g) =>
      g !== body &&
      paired.includes(houses[g]) &&
      !policy.mutual_exemptions.some(
        (pair: string[]) => pair.includes(g) && pair.includes(body),
      ),
  );
}

// Sign ingresses of any graha can change a contact or a vedha blocker.
function* signIntervals(
  port: EphemerisPort,
  kb: Catalogue,
  input: VedicTransitAreaInput,
  start: number,
  end: number,
) {
  const { windowStartUtc, windowEndUtc } = input;
  const gochara = computeGochara(port, kb, {
    ...input,
    startUtc: windowStartUtc,
    endUtc: windowEndUtc,
  });
  const cuts = new Set([start, end]);
  const windows = gochara.admin.rows.map((row) => {
    const trueNode =
      input.nodeType === 'true' && (row.body === 'rahu' || row.body === 'ketu');
    const spans = trueNode
      ? transitWindows(port, row.body, start, end, 0, 'true').map((w) => ({
          at: w.start,
          sign: mod(w.cell, 12),
        }))
      : row.windows.map((w) => ({
          at: birthEpoch(w.startUtc, 'UTC', 'known').jdUt,
          sign: w.sign - 1,
        }));
    for (const w of spans) if (w.at > start && w.at < end) cuts.add(w.at);
    return { body: row.body, spans, cursor: 0 };
  });
  const edges = [...cuts].sort((a, b) => a - b);
  for (let i = 0; i < edges.length - 1; i++) {
    const a = edges[i],
      b = edges[i + 1];
    const startUtc = i === 0 ? windowStartUtc : utcAtJulianDay(a),
      endUtc = i === edges.length - 2 ? windowEndUtc : utcAtJulianDay(b);
    const signs = Object.fromEntries(
      windows.map((w) => {
        while (w.cursor + 1 < w.spans.length && w.spans[w.cursor + 1].at <= a)
          w.cursor++;
        return [w.body, w.spans[w.cursor].sign];
      }),
    ) as Record<Graha, number>;
    yield { startUtc, endUtc, signs };
  }
}

function moonTestimony(
  kb: Catalogue,
  houses: Record<Graha, number> | null,
  reverse: boolean,
) {
  return Object.fromEntries(
    bodies.map((body) => {
      const base = !houses
        ? null
        : (rule(kb, 'transits.' + body + '-moon-house-' + houses[body]).evidence
            .direction as string);
      const blocked = !houses
        ? null
        : (vedhaAt(kb, body, houses, false)?.blocked ?? false);
      const relief =
        reverse && houses ? reliefSources(kb, body, houses) : undefined;
      return [
        body,
        {
          base,
          blocked,
          stance: blocked && base === 'support' ? 'neutral' : base,
          relief,
        },
      ];
    }),
  );
}
export function createVedicTransitAreaEngine(
  port: EphemerisPort,
  dashaEngine?: ReturnType<typeof createVedicDashaWindowEngine>,
) {
  const kb = loadCatalogue(),
    policy = resource(kb, 'transits/qualifiers');
  const dasha = dashaEngine ?? createVedicDashaWindowEngine(port, kb);
  const aspects = resource(kb, 'aspects/full-graha').inclusive_distances;
  const lords = resource(kb, 'signs/catalog').signs as { lord: string }[];
  const pace = commonData().resources['life-areas/pipeline.yaml'].transit.pace;
  function computeFacts(input: VedicTransitAreaInput) {
    const { windowStartUtc, windowEndUtc } = input;
    const duration =
      utcNanoseconds(windowEndUtc) - utcNanoseconds(windowStartUtc);
    if (duration <= 0n || duration > 400n * 86400000000000n)
      throw new RangeError('Expected a positive window of at most 400 days');
    if (!(Math.abs(input.latitude) < 90 && Math.abs(input.longitude) <= 180))
      throw new RangeError('Invalid birthplace');
    if (
      input.nodeType !== undefined &&
      !['mean', 'true'].includes(input.nodeType)
    )
      throw new RangeError('Unknown node type');
    if (input.vedha && !['forward', 'vipareeta-vedha'].includes(input.vedha))
      throw new RangeError('Unknown vedha convention');
    const requested = [
      ...new Set(input.areas ?? Object.keys(policy.areas)),
    ] as string[];
    if (requested.some((key) => !Object.hasOwn(policy.areas, key)))
      throw new RangeError('Unknown transit area');
    const tier =
      input.timePrecision === 'unknown' || input.timePrecision === '±1 h'
        ? 'C'
        : input.timePrecision === 'known' || input.timePrecision === 'exact'
          ? 'A'
          : 'B';
    const natal = stableNatalSigns(port, input, tier);
    const av = binduTable(kb, natal);
    const start = birthEpoch(windowStartUtc, 'UTC', 'known').jdUt,
      end = birthEpoch(windowEndUtc, 'UTC', 'known').jdUt;
    if (end <= start)
      throw new RangeError('Window is shorter than ephemeris resolution');
    const areaLists = requested.map(areaRecords);
    const doubles = timeline<Double>(),
      saturn = timeline<Phase>();
    const references = (['moon', 'lagna'] as const).filter(
      (ref) => natal[ref] !== undefined,
    );
    const bindings = areaLists.flatMap((area) =>
      references.map((reference) => ({
        area,
        reference,
        targets: (policy.areas[area.area].houses as number[]).map((h) => {
          const sign = mod(natal[reference] + h - 1, 12);
          return { h, sign, lordSign: natal[lords[sign].lord] };
        }),
      })),
    );
    for (const { startUtc, endUtc, signs } of signIntervals(
      port,
      kb,
      input,
      start,
      end,
    )) {
      const houses =
        natal.moon === undefined
          ? null
          : (Object.fromEntries(
              bodies.map((g) => [g, distance(signs[g], natal.moon)]),
            ) as Record<Graha, number>);
      const saturnHouse = houses?.saturn,
        phaseName = phase(saturnHouse);
      if (phaseName && saturnHouse)
        saturn.add(startUtc, endUtc, {
          phase: phaseName,
          house: saturnHouse,
          tag: phaseName === 'kantaka' ? 'MODERN/POPULAR' : 'CLASSICAL',
          rule:
            phaseName === 'kantaka'
              ? resource(kb, 'transits/evidence').phase_variants.kantaka_rule
              : 'vedic.transits.' + phaseName,
        });
      const paced =
        av &&
        (['jupiter', 'saturn'] as const).every(
          (body) =>
            av[signs[body]].sav >= pace.minimum_sav_each &&
            av[signs[body]].counts[body] >= pace.minimum_own_bav_each,
        );
      const moonRows = moonTestimony(
        kb,
        houses,
        input.vedha === 'vipareeta-vedha',
      );
      const reaches = (body: Graha, t: number | undefined) =>
        t !== undefined &&
        (signs[body] === t || aspects[body].includes(distance(t, signs[body])));
      for (const { area, reference, targets } of bindings) {
        const hit = (body: Graha, t: (typeof targets)[number]) =>
          reaches(body, t.sign) || reaches(body, t.lordSign);
        const both = targets.filter(
          (t) => hit('jupiter', t) && hit('saturn', t),
        );
        for (const t of both)
          doubles.add(startUtc, endUtc, {
            area: area.area,
            reference,
            house: t.h,
            paceSupported: paced,
            tag: 'MODERN',
            rule: 'vedic.transits.double-transit',
          });
        for (const body of bodies) {
          const contacts = targets.filter((t) => hit(body, t)).map((t) => t.h);
          if (!contacts.length) continue;
          const slow = body === 'jupiter' || body === 'saturn',
            moon = reference === 'moon',
            m = moonRows[body];
          const band = av?.[signs[body]].band[body] ?? null;
          const phaseChallenge =
            moon && body === 'saturn' && !!phaseName && phaseName !== 'kantaka';
          const facts: Facts = {
            'transit.contact.area_target': true,
            'transit.bav.band': band,
            'transit.bav.supportive':
              band === null ? null : band === 'Supportive',
            'transit.double.pace_supported': slow ? paced : null,
            ['transit.double.' + (moon ? 'moon_target' : 'common_target')]:
              slow && both.length > 0,
          };
          if (moon)
            Object.assign(facts, {
              'transit.moon.house_stance': m.base,
              'transit.vedha.blocked': m.blocked,
              'transit.saturn.phase_challenge': phaseChallenge,
            });
          const house = distance(signs[body], natal[reference]);
          const chip = {
            body,
            reference,
            rank: moon ? ('primary' as const) : ('secondary' as const),
            house,
            targetHouses: contacts,
            moonHouse: houses?.[body] ?? null,
            stance: m.stance,
            rule:
              'vedic.transits.' + body + '-' + reference + '-house-' + house,
            ...(moon && m.relief ? { reliefSources: m.relief, reliefRule: resource(kb, 'transits/vedha').reverse_variant.rule_id as string } : {}),
          };
          const support: string[] = [];
          if (evaluate(policy.predicates.support, facts)) {
            if (moon && m.base === 'support' && !m.blocked)
              support.push('moon-house');
            if (band === 'Supportive') support.push('bav');
            if (slow && both.length && paced) support.push('double-transit');
          }
          if (slow && av && av[signs[body]].sav >= 28)
            area.support.add(startUtc, endUtc, {
              ...chip,
              reasons: ['sav'],
              tag: 'MODERN',
            });
          if (support.length)
            area.support.add(startUtc, endUtc, {
              ...chip,
              reasons: support,
              tag: support.includes('double-transit') ? 'MODERN' : 'CLASSICAL',
            });
          if (evaluate(policy.predicates.challenge, facts)) {
            const reasons: string[] = [];
            if (moon && m.blocked) reasons.push('vedha');
            if (band === 'Take care') reasons.push('bav');
            if (phaseChallenge) reasons.push('saturn-phase');
            if (moon && m.base === 'caution') reasons.push('moon-house');
            area.challenge.add(startUtc, endUtc, {
              ...chip,
              reasons,
              tag: 'CLASSICAL',
            });
            area.watches.add(startUtc, endUtc, {
              ...chip,
              reasons,
              rule: 'vedic.transits.' + area.area + '-watch',
              tag: 'MODERN/POPULAR',
            });
          }
        }
      }
    }
    return {
      convention: {
        tier,
        nodeType: input.nodeType ?? 'mean',
        tag: 'MODERN/POPULAR',
        vedha: 'forward',
        vipareetaRequested: input.vedha === 'vipareeta-vedha',
        defaults: {
          referenceOrder: ['moon', 'lagna'],
          pace: 'transit.double.pace_supported',
          intervals: 'clipped-half-open',
          minimumDashaOverlapDays: 1,
          kakshyaDetail: 'admin-only',
          nodeKakshya: 'no-bav-row',
        },
      },
      window: { windowStartUtc, windowEndUtc },
      areas: areaLists.map((a) => ({
        area: a.area,
        support: a.support.rows,
        challenge: a.challenge.rows,
        watches: a.watches.rows,
      })),
      ...transitLinks(port, kb, dasha, input, tier, natal, start, end),
      doubleTransit: doubles.rows,
      saturn: saturn.rows,
    };
  }
  return {
    id: 'vedic-transit-areas',
    namespace: 'vedic',
    featureFlag: 'engine.vedic',
    computeFacts,
  };
}

type Result = ReturnType<
  ReturnType<typeof createVedicTransitAreaEngine>['computeFacts']
>;
export function projectVedicTransitAreas(
  result: Result,
  locale: 'en' | 'kn' | 'hi',
  approved: ReadonlySet<string>,
) {
  const { rules, readings, messages } = dailyCopy(locale, 1);
  return result.areas.map((a) => {
    const ids = new Set<string>();
    if (a.watches.length) ids.add('vedic.transits.' + a.area + '-watch');
    if (result.doubleTransit.some((d) => d.area === a.area))
      ids.add('vedic.transits.double-transit');
    for (const [key, matched] of [
      ['over-natal-graha', result.natalLinks.length > 0],
      [
        'over-dasha-lord',
        result.dashaLinks.some((d) => d.levels.some((l) => l !== 'pratyantar')),
      ],
      ['raw-bav-kakshya', result.kakshya.some((k) => k.contributorMark)],
    ] as const) {
      if (
        matched &&
        rules['vedic.transits.' + key].rule.life_areas.includes(a.area)
      )
        ids.add('vedic.transits.' + key);
    }
    const user_text = [...ids]
      .filter((id) => approved.has(id))
      .flatMap((id) => {
        const text = messages[readings[rules[id]?.public_key]?.user_text];
        return typeof text === 'string' ? [text] : [];
      });
    return { area: a.area, user_text };
  });
}
