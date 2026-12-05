import type { EphemerisPort } from '@bhava360/core';
import type { VedicTodayInput } from './vedic-today';
import { loadCatalogue } from './catalogue';
import { birthWindow, lunarSeed } from './dasha-common';
import { stableNatalSigns } from './vedic-month';
import { bodies, defaults, distance, mod, resource, strengthChart } from './strength-chart';
import { motion } from './transit-windows';
import { evaluate, type Facts } from './strength-profiles';
import type { VedicFacts } from './index';
import type { DashaWindowResult } from './dasha-window';

export type NatalMatch = {
  ruleId: string;
  lifeAreas: string[];
  factor: 'placement' | 'house-lord' | 'birth-star' | 'chapter-lord' | 'navamsa';
  layer: 'base' | 'chapter';
  evidence: string[];
};
type Predicate = Parameters<typeof evaluate>[0];
type Modifier = { when?: Predicate; effect?: string };
export function createVedicNatalReadingEngine(port: EphemerisPort) {
  const kb = loadCatalogue();
  const lords = resource(kb, 'signs/catalog').signs as { lord: keyof VedicFacts['grahas'] }[];
  const chapterIds = Object.keys(kb.rules).filter((id) =>
    /^vedic\.dashas-vimshottari\..+-house-lord$/.test(id),
  );
  function computeFacts(
    input: Omit<VedicTodayInput, 'localDate' | 'timingCity'>,
    active: Pick<DashaWindowResult['periods'][number], 'level' | 'lord'>[],
  ) {
    const matches: NatalMatch[] = [];
    const natalFacts: Facts = {};
    const candidates: {
      id: string;
      factor: NatalMatch['factor'];
      body: string;
    }[] = [];
    function match(
      ruleId: string,
      factor: NatalMatch['factor'],
      facts: Facts,
      evidence: string[],
    ) {
      const rule = kb.rules[ruleId]?.rule;
      if (!rule || evaluate(rule.conditions, facts) !== true) return;
      const modifiers: Modifier[] = [
        ...rule.exceptions,
        ...rule.strength_notes,
      ];
      const effects = modifiers
        .filter((m) => m.when && evaluate(m.when, facts) === true)
        .flatMap((m) => m.effect ?? []);
      matches.push({
        ruleId,
        factor,
        layer: factor === 'chapter-lord' ? 'chapter' : 'base',
        lifeAreas: rule.life_areas,
        evidence: [...evidence, ...effects],
      });
    }
    const seed = lunarSeed(port, input, kb.widths.nakshatra);
    if (seed.stable) {
      const id = kb.nakshatras[seed.star].id;
      match(id, 'birth-star', { 'd1.moon.nakshatra': id.split('.').pop() }, [
        'moon',
      ]);
    }
    if (input.timePrecision !== 'known' && input.timePrecision !== 'exact')
      return matches;
    const signs = stableNatalSigns(port, input, 'A'),
      lagna = signs.lagna;
    if (lagna === undefined) return matches;
    const { bounds } = birthWindow(input);
    for (const body of bodies) {
      if (body === 'rahu' || body === 'ketu') {
        const [a, b] = bounds.map((t) =>
          Math.floor(motion(port, t, body, input.nodeType).longitude / 30),
        );
        if (a === b) signs[body] = a;
      }
      if (signs[body] === undefined) continue;
      const house = distance(signs[body], lagna);
      natalFacts['d1.' + body + '.house_from_lagna'] = house;
      candidates.push({
        id: `vedic.planets-in-houses.${body}-house-${house}`,
        factor: 'placement',
        body,
      });
    }
    const owners = new Map<string, Facts>();
    for (let n = 1; n <= 12; n++) {
      const lord = lords[(lagna + n - 1) % 12].lord;
      const facts = owners.get(lord) ?? {};
      facts['dasha.active_lord.owns_house_' + n] = true;
      owners.set(lord, facts);
      if (signs[lord] === undefined) continue;
      const house = distance(signs[lord], lagna);
      natalFacts['d1.lord_' + n + '.distance_from_lagna'] = house;
      candidates.push({
        id: `vedic.house-lords.lord-${n}-in-house-${house}`,
        factor: 'house-lord',
        body: lord,
      });
    }
    for (const { id, factor, body } of candidates)
      match(id, factor, natalFacts, [body]);
    for (const { level, lord } of active) {
      if (level === 'pratyantar') continue;
      const facts = { ...natalFacts, ...owners.get(lord) };
      for (const id of chapterIds)
        match(id, 'chapter-lord', facts, [level, lord]);
    }
    return matches;
  }
  function computeNavamsa(chart: VedicFacts): NatalMatch[] {
    const d1 = chart.vargas.D1.positions;
    const d9 = chart.vargas.D9;
    if (d9.read_access !== 'MVP' || d9.convention.timePrecision === 'unknown') return [];
    const positions = d9.positions;
    const dignity = strengthChart(kb, chart, defaults);
    function supported(body: keyof VedicFacts['grahas'] | undefined) {
      const sign = body && positions[body].interpretationSign;
      if (!body || !sign) return false;
      const label = dignity.label(body, sign - 1, mod(dignity.lon[body] * 9, 30));
      return label !== null && [
        'own-sign', 'exaltation-sign', 'exaltation-peak', 'moolatrikona', 'mitra', 'adhi-mitra',
      ].includes(label);
    }
    const rising = d1.lagna?.interpretationSign;
    const seventh = rising ? lords[(rising + 5) % 12].lord : undefined;
    const facts = {
      'varga.d9.vargottama': bodies.some(body => d1[body].interpretationSign !== null &&
        d1[body].interpretationSign === positions[body].interpretationSign),
      'varga.d9.venus_dignity': supported('venus'),
      'varga.d9.d1_seventh_lord_dignity': supported(seventh),
    };
    return ['d9-vargottama', 'd9-venus-dignity', 'd9-d1-seventh-lord-dignity'].flatMap(id => {
      const ruleId = 'vedic.vargas.' + id;
      const rule = kb.rules[ruleId]?.rule;
      return rule?.release === 'mvp' && evaluate(rule.conditions, facts) === true
        ? [{ ruleId, lifeAreas: rule.life_areas, layer: 'base', factor: 'navamsa', evidence: [] }]
        : [];
    });
  }
  return { computeFacts, computeNavamsa };
}
