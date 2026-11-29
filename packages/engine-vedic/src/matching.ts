import type { EphemerisPort } from '@bhava360/core';
import { birthWindow, type TimePrecision } from './dasha-common';
import type { VedicFacts, VedicInput } from './index';
import type { Catalogue } from './catalogue';
import {
  defaults,
  resource,
  strengthChart,
  rule,
  type Profile,
} from './strength-chart';
import { evaluate, marsPartnership } from './strength-profiles';
import { matchingTables, moonState, type MoonState } from './matching-tables';

type Variant = 'kb10' | 'raman';
type Locale = 'en' | 'kn' | 'hi';
type Manglik = Profile['manglik'];
interface Partner extends Omit<VedicInput, 'timePrecision' | 'nodeType'> {
  timePrecision: TimePrecision;
  consent?: boolean;
  role?: 'row' | 'column';
}
export interface MatchingInput {
  partners: readonly [Partner, Partner];
  profile?: 'north' | 'raman-ten-porutham';
  parihara?: { nadi?: Variant; bhakoot?: Variant };
  manglik?: Manglik;
  marsReference?: Profile['marsReference'];
  regionalList?: Profile['regionalList'];
}

export function parihara(
  a: MoonState,
  b: MoonState,
  points: { nadi: number; bhakoot: number },
  friendly: boolean,
  selection: Record<'nadi' | 'bhakoot', Variant>,
) {
  const quarter = (m: MoonState) =>
    [0, 1, 2, 2, 1, 0][((m.star - 1) * 4 + m.pada - 1) % 6];
  const nadi =
    selection.nadi === 'raman'
      ? quarter(a) !== quarter(b)
      : (a.star === b.star && a.pada !== b.pada) ||
        (a.sign === b.sign && a.star !== b.star);
  function effect(points: number, eligible: boolean, variant: Variant) {
    return points === 0 && eligible
      ? variant === 'raman'
        ? ('cancel' as const)
        : ('soften' as const)
      : null;
  }
  return {
    nadi: effect(points.nadi, nadi, selection.nadi),
    bhakoot: effect(points.bhakoot, friendly, selection.bhakoot),
  };
}

type Natal = ReturnType<typeof marsPartnership>;
export function compareMars(
  kb: Catalogue,
  row: Natal,
  column: Natal,
  profile: Manglik,
) {
  const both = row.survives === true && column.survives === true;
  const facts = {
    'dosha.mars.pair_balanced': both,
    'dosha.mars.relief_profile': profile,
  };
  const balanced =
    both &&
    rule(kb, 'doshas.mars-partnership').exceptions.some(
      (e: { when: Parameters<typeof evaluate>[0]; effect: string }) =>
        e.effect === 'cancel' && evaluate(e.when, facts) === true,
    );
  const known = row.survives !== null && column.survives !== null;
  const difference =
    known && !balanced && (row.survives === true || column.survives === true);
  return { row, column, balanced, difference, known };
}
export function matchingSummary(
  total: number,
  points: { nadi: number; bhakoot: number },
  relief: ReturnType<typeof parihara>,
  mars: Pick<ReturnType<typeof compareMars>, 'balanced' | 'difference'>,
) {
  const band = total < 18 ? 'care' : total < 25 ? 'mixed' : 'close';
  const messages = ['understanding', band];
  let caution = mars.difference;
  for (const key of ['bhakoot', 'nadi'] as const) {
    if (points[key] !== 0) continue;
    if (relief[key]) messages.push(key + '-relief');
    // The summary counts each uncancelled caution once, even when softened.
    if (relief[key] !== 'cancel') caution = true;
  }
  if (mars.balanced) messages.push('kuja-balance');
  if (mars.difference) messages.push('kuja-difference');
  messages.push('prompt');
  const tone =
    band === 'care'
      ? 'Take care'
      : band === 'close' && !caution
        ? 'Supportive'
        : 'Steady';
  return { band, tone, messages };
}

export function createMatching(
  port: EphemerisPort,
  kb: Catalogue,
  computeFacts: (input: VedicInput) => VedicFacts,
) {
  const tables = matchingTables(kb);
  const policy = resource(kb, 'matching/summary');
  const maxima = resource(kb, 'matching/factors').weights as Record<
    keyof ReturnType<typeof tables.northern>,
    number
  >;
  return (input: MatchingInput) => {
    const [first, second] = input.partners;
    if (first?.consent !== true || second?.consent !== true) return null;
    const row = first.role === 'row' ? first : second,
      column = row === first ? second : first;
    if (row.role !== 'row' || column.role !== 'column') return null;
    const profile = input.profile ?? 'north',
      manglik = input.manglik ?? defaults.manglik;
    const selection = {
      nadi: input.parihara?.nadi ?? 'kb10',
      bhakoot: input.parihara?.bhakoot ?? 'kb10',
    };
    if (
      !['north', 'raman-ten-porutham'].includes(profile) ||
      !Object.hasOwn(
        resource(kb, 'doshas/profiles').manglik.relief_profiles,
        manglik,
      ) ||
      Object.values(selection).some((v) => !['kb10', 'raman'].includes(v)) ||
      (profile !== 'north' && input.parihara)
    )
      throw new RangeError('Invalid matching convention');
    const marsReference = input.marsReference ?? defaults.marsReference;
    if (
      !['lagna', 'moon', 'venus'].includes(marsReference) ||
      (input.regionalList !== undefined &&
        !['lagna_five', 'four'].includes(input.regionalList))
    )
      throw new RangeError('Invalid Manglik reference or house list');
    const options = {
      ...defaults,
      manglik,
      marsReference,
      regionalList: input.regionalList,
    };
    function natal(p: Partner) {
      const { bounds } = birthWindow(p);
      const timePrecision =
        p.timePrecision === 'unknown'
          ? 'unknown'
          : ['known', 'exact'].includes(p.timePrecision)
            ? 'known'
            : 'approximate';
      const facts = computeFacts({ ...p, timePrecision, nodeType: 'mean' });
      const moon = facts.grahas.moon;
      const state = {
        ...moonState(moon.longitude),
        sign: moon.sign,
        star: moon.nakshatra.number,
        pada: moon.pada,
      };
      // Sidereal Moon motion is forward throughout a birth interval. Compare both ends,
      // including the Vashya half-sign split for the northern table.
      if (
        !bounds.every((t) => {
          const at = port.longitude(t, 'moon', 'lahiri');
          const s = moonState(at.longitude);
          return (
            at.flag === facts.convention.ephemerisFlag &&
            state.star === s.star &&
            state.pada === s.pada &&
            state.sign === s.sign &&
            (profile !== 'north' || tables.vashya(state) === tables.vashya(s))
          );
        })
      )
        return null;
      const c = strengthChart(kb, facts, options);
      if (
        p.timePrecision === '±1 h' ||
        !bounds.every(
          (t) =>
            c.rising ===
            Math.floor(
              port.ascendant(t, p.latitude, p.longitude, 'lahiri') / 30,
            ),
        )
      )
        c.rising = null;
      return { moon: state, mars: marsPartnership(kb, c, options) };
    }
    const a = natal(row),
      b = natal(column);
    if (!a || !b) return null;
    const mars = compareMars(kb, a.mars, b.mars, manglik);
    const convention = {
      profile,
      parihara: profile === 'north' ? selection : null,
      manglik,
      reference: marsReference,
      regionalList:
        manglik === 'regional-lagna'
          ? (options.regionalList ?? 'lagna_five')
          : null,
      ayanamsa: 'lahiri',
    } as const;
    const common = { convention, moons: { row: a.moon, column: b.moon }, mars };
    if (profile === 'raman-ten-porutham')
      return {
        admin: { ...common, profile, factors: tables.southern(a.moon, b.moon) },
        copy: null,
      };
    const factors = tables.northern(a.moon, b.moon);
    const total = Object.values(factors).reduce((sum, v) => sum + v, 0);
    const exceptions = parihara(
      a.moon,
      b.moon,
      factors,
      tables.friendly(a.moon, b.moon),
      selection,
    );
    const summary = matchingSummary(total, factors, exceptions, mars);
    const copy = (locale: Locale) => ({
      localized_tone: policy.tone_labels[summary.tone][locale] as string,
      user_text: summary.messages.map(
        (key) => policy.messages[key][locale] as string,
      ),
    });
    return {
      admin: {
        ...common,
        profile,
        factors,
        maxima: { ...maxima },
        total,
        exceptions,
        summary,
      },
      copy:
        manglik === 'library' && marsReference === 'lagna'
          ? { en: copy('en'), kn: copy('kn'), hi: copy('hi') }
          : null,
    };
  };
}

export function projectMatching(
  result: ReturnType<ReturnType<typeof createMatching>>,
  locale: Locale,
) {
  if (!result?.copy || !['en', 'kn', 'hi'].includes(locale)) return null;
  const { localized_tone, user_text } = result.copy[locale];
  return { localized_tone, user_text: [...user_text] };
}
