import type { EphemerisPort } from '@bhava360/core';
import { readFileSync } from 'node:fs';
import { loadCatalogue } from './catalogue';
import { birthWindow } from './dasha-common';
import {
  natalDoshas,
  natalDoshaFacts,
  type DoshaSample,
  type NatalDosha,
} from './dosha-facts';
import type { VedicInput } from './index';
import { evaluate, resolveDosha } from './strength-profiles';
import { mod, planets, resource } from './strength-chart';

export function createVedicDoshaEngine(port: EphemerisPort) {
  const kb = loadCatalogue();
  return {
    id: 'vedic-doshas' as const,
    computeFacts(input: VedicInput) {
      const { latitude, longitude, timePrecision, nodeType = 'mean' } = input;
      if (
        !Number.isFinite(latitude) ||
        Math.abs(latitude) >= 90 ||
        !Number.isFinite(longitude) ||
        Math.abs(longitude) > 180 ||
        !['mean', 'true'].includes(nodeType)
      )
        throw new RangeError('Invalid birthplace or node convention');
      const { epoch, bounds } = birthWindow(input);
      const unknown = timePrecision === 'unknown';
      const times = new Set<number>(unknown ? [] : [epoch.jdUt]);
      if (timePrecision !== 'known') {
        times.add(bounds[1]);
        for (let t = bounds[0]; t < bounds[1]; t += 1 / 1440) times.add(t);
      }
      const orbit = nodeType === 'true' ? 'trueNode' : 'meanNode';
      const flag = port.longitude(
        unknown ? bounds[0] : epoch.jdUt,
        orbit,
        'lahiri',
      ).flag;
      const samples: DoshaSample[] = [];
      for (const t of times) {
        const lon: Record<string, number> = {};
        for (const body of [...planets, 'rahu'] as const) {
          if (unknown && body === 'moon') continue;
          const reading = port.longitude(
            t,
            body === 'rahu' ? orbit : body,
            'lahiri',
          );
          if (reading.flag !== flag)
            throw new Error('Mixed ephemerides in birth window');
          lon[body] = reading.longitude;
        }
        lon.ketu = mod(lon.rahu + 180);
        samples.push({
          lon,
          sign: Object.fromEntries(
            Object.entries(lon).map(([body, value]) => [
              body,
              Math.floor(value / 30),
            ]),
          ),
          rising: unknown
            ? null
            : Math.floor(port.ascendant(t, latitude, longitude, 'lahiri') / 30),
        });
      }
      const { facts, bound } = natalDoshaFacts(samples, unknown);
      function record(slug: NatalDosha) {
        const resolved = resolveDosha(kb, slug, facts);
        const rule = kb.rules[resolved.id].rule;
        const witnesses = bound[slug].map(({ body, node, ...pair }) => ({
          body,
          node,
          'dosha.node.contact_within_one_degree':
            pair['dosha.node.contact_within_one_degree'],
        }));
        const notes = rule.strength_notes as {
          when: Parameters<typeof evaluate>[0];
          effect: string;
        }[];
        const effects = new Set(resolved.effects);
        if (resolved.formed) {
          for (const note of notes) {
            const bindings =
              slug === 'nodal-axis'
                ? [facts]
                : witnesses.map((pair) => ({ ...facts, ...pair }));
            if (bindings.some((binding) => evaluate(note.when, binding)))
              effects.add(note.effect);
          }
        }
        return {
          formed: resolved.formed,
          bound: witnesses,
          survives: resolved.survives,
          effects: [...effects],
          confidence: rule.confidence as string,
          visibility:
            slug === 'nodal-axis'
              ? (resource(kb, 'doshas/profiles').kaal_sarp.visibility as string)
              : 'standard',
        };
      }
      return {
        convention: {
          ayanamsaId: 'lahiri',
          nodeType,
          ephemerisFlag: flag,
          timePrecision,
          defaults: {
            formation: 'shared-sign-no-degree-limit',
            nodeType: 'mean',
            confined: 'inclusive',
            strictInterior: 'exclusive',
            severityRanking: false,
            doshaCount: false,
          },
        },
        facts,
        records: Object.fromEntries(
          natalDoshas.map((slug) => [slug, record(slug)]),
        ) as Record<NatalDosha, ReturnType<typeof record>>,
      };
    },
  };
}

type Result = ReturnType<
  ReturnType<typeof createVedicDoshaEngine>['computeFacts']
>;
export function projectVedicDoshas(
  result: Result,
  approved: ReadonlySet<string>,
  locale: 'en' | 'kn' | 'hi',
  { detail = false } = {},
) {
  if (!['en', 'kn', 'hi'].includes(locale)) return null;
  const ids = natalDoshas
    .filter(
      (slug) =>
        (slug !== 'nodal-axis' || detail) &&
        result.records[slug].survives === true,
    )
    .map((slug) => 'vedic.doshas.' + slug)
    .filter((id) => approved.has(id));
  if (!ids.length) return null;
  function bundle(path: string) {
    return JSON.parse(
      readFileSync(
        new URL('../../../kb/dist-json/' + path + '.json', import.meta.url),
        'utf8',
      ),
    );
  }
  const admin = bundle('admin/vedic'),
    readings = bundle('public/vedic').readings,
    messages = bundle('public/locales/' + locale).messages;
  const user_text = ids.flatMap((id) => {
    const text = messages[readings[admin.rules[id]?.public_key]?.user_text];
    return typeof text === 'string' ? [text] : [];
  });
  return user_text.length
    ? {
        localized_tone: admin.resources['vedic/matching/summary.yaml']
          .tone_labels['Take care'][locale] as string,
        user_text,
      }
    : null;
}
