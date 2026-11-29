import type { ClassicalPlanet, EphemerisPort } from '@bhava360/core';
import { readFileSync } from 'node:fs';
import type { VedicInput } from './index';
import { pointContext } from './point-context';
import {
  bodies,
  defaults,
  distance,
  mod,
  planets,
  resource,
  rule,
  strengthChart,
  type Chart,
} from './strength-chart';
import type { Catalogue } from './catalogue';

type Truth = boolean | null;
function any(values: Truth[]): Truth {
  return values.includes(true) || (values.includes(null) ? null : false);
}
function and(a: Truth, b: Truth): Truth {
  return a === false || b === false
    ? false
    : a === null || b === null
      ? null
      : true;
}
function stable<T>(values: T[]): T | null {
  return values.every((v) => v === values[0]) ? values[0] : null;
}

export function avasthaStates(
  kb: Catalogue,
  c: Chart,
  g: ClassicalPlanet,
  house: number | null,
  aspect: (a: string, b: string) => Truth = c.aspect,
) {
  const sign = c.sign[g],
    host = c.signs[sign].lord,
    relative = c.friendships[g][host];
  const exalted =
    resource(kb, 'dignity/sign-dignities').grahas[g].exaltation ===
    c.signs[sign].id;
  const debilitated =
    resource(kb, 'dignity/sign-dignities').grahas[g].debilitation ===
    c.signs[sign].id;
  const others = bodies.filter((p) => p !== g),
    joined = others.filter((p) => c.sign[p] === sign);
  const friendly = (r: string) => r === 'mitra' || r === 'adhi-mitra';
  const hostile = (r: string) => r === 'shatru' || r === 'adhi-shatru';
  const enemy = (p: string) => hostile(c.friendships[g][p]);
  const friend = (p: string) => friendly(c.friendships[g][p]);
  const aspects = (group: readonly string[]) =>
    any(group.map((p) => aspect(p, g)));
  const enemies = others.filter(enemy),
    malefics = others.filter((p) => !c.benefic[p]);
  const enemyAspect = aspects(enemies),
    beneficAspect = aspects(others.filter((p) => c.benefic[p]));
  const maleficJoin = joined.some((p) => !c.benefic[p]);
  const own = host === g;
  return {
    deeptadi: {
      deepta: exalted,
      swastha: own,
      pramudita: !own && relative === 'adhi-mitra',
      shanta: !own && relative === 'mitra',
      dina: !own && relative === 'sama',
      vikala: maleficJoin,
      duhkita: !own && relative === 'shatru',
      khala: !own && relative === 'adhi-shatru',
      kopa: c.combust[g],
    },
    jagradadi:
      exalted || own
        ? 'jagrat'
        : debilitated || hostile(relative)
          ? 'sushupti'
          : 'swapna',
    lajjitadi: {
      lajjita:
        house === null
          ? null
          : house === 5 &&
            joined.some((p) => ['rahu', 'ketu', 'saturn', 'mars'].includes(p)),
      garvita: exalted || c.labels[g] === 'moolatrikona',
      kshudhita:
        (!own && hostile(relative)) ||
        joined.some(enemy) ||
        joined.includes('saturn'),
      trishita: and(
        sign % 4 === 3,
        and(enemyAspect, beneficAspect === null ? null : !beneficAspect),
      ),
      mudita: any([
        !own && friendly(relative),
        joined.some(friend),
        aspects(others.filter(friend)),
        joined.includes('jupiter'),
      ]),
      kshobhita: and(
        joined.includes('sun'),
        any([
          aspects(malefics),
          enemyAspect,
          joined.some((p) => p !== 'sun' && !c.benefic[p]),
        ]),
      ),
    },
  };
}
function stableFlags(rows: Record<string, Truth>[]) {
  return Object.fromEntries(
    Object.keys(rows[0]).map((key) => [key, stable(rows.map((r) => r[key]))]),
  );
}
export function createVedicAvasthaEngine(port: EphemerisPort) {
  const context = pointContext(port),
    kb = context.kb;
  const family = (key: string) => resource(kb, 'avasthas/' + key);
  const baladi = rule(kb, 'states.baladi').state;
  function record<T>(name: string, value: T) {
    const table = family(name);
    return {
      fact: table.fact_key as string,
      visibility: table.visibility as string,
      tag: table.tag as string,
      value,
    };
  }
  return {
    id: 'vedic-avasthas',
    computeFacts(input: VedicInput) {
      const { convention, lagna, solar, times, sample } =
        context.prepare(input);
      const samples = times.map((t) => {
        const f = sample(t);
        return { t, f, c: strengthChart(kb, f, defaults) };
      });
      function states(g: ClassicalPlanet) {
        const snapshots = samples.map(({ t, f, c }) => {
          const p = f.grahas[g],
            deg = p.longitude % 30;
          const table =
            p.sign % 2 ? baladi.odd_sign_order : baladi.even_sign_order;
          const house = lagna ? distance(p.sign, lagna.sign) : null;
          const ghatis = solar ? Math.floor((t - solar.rise) * 60) : null;
          const index =
            lagna && ghatis !== null
              ? mod(
                  p.nakshatra.number *
                    (planets.indexOf(g) + 1) *
                    (1 + Math.floor((deg * 3) / 10)) +
                    f.grahas.moon.nakshatra.number +
                    ghatis +
                    lagna.sign,
                  12,
                ) || 12
              : null;
          return {
            ...avasthaStates(kb, c, g, house),
            baladi: table[Math.floor(deg / baladi.width_degrees)] as string,
            shayanadi:
              index === null
                ? null
                : Object.keys(family('shayanadi').states).find(
                    (k) => family('shayanadi').states[k] === index,
                  )!,
          };
        });
        return {
          deeptadi: record(
            'deeptadi',
            stableFlags(snapshots.map((s) => s.deeptadi)),
          ),
          jagradadi: record(
            'jagradadi',
            stable(snapshots.map((s) => s.jagradadi)),
          ),
          lajjitadi: record(
            'lajjitadi',
            stableFlags(snapshots.map((s) => s.lajjitadi)),
          ),
          shayanadi: record(
            'shayanadi',
            stable(snapshots.map((s) => s.shayanadi)),
          ),
          baladi: {
            fact: 'd1.state.baladi',
            visibility: 'approval-gated',
            tag: 'CLASSICAL',
            value: stable(snapshots.map((s) => s.baladi)),
          },
        };
      }
      return {
        convention,
        grahas: Object.fromEntries(
          planets.map((g) => [g, states(g)]),
        ) as Record<ClassicalPlanet, ReturnType<typeof states>>,
      };
    },
  };
}
type Result = ReturnType<
  ReturnType<typeof createVedicAvasthaEngine>['computeFacts']
>;
export function projectVedicAvasthas(
  result: Result,
  locale: 'en' | 'kn' | 'hi',
  {
    study = false,
    approved = new Set<string>(),
  }: { study?: boolean; approved?: ReadonlySet<string> } = {},
): string[] {
  if (!['en', 'kn', 'hi'].includes(locale)) return [];
  const id = 'vedic.states.baladi';
  if (!study && !approved.has(id)) return [];
  function bundle(path: string) {
    return JSON.parse(
      readFileSync(
        new URL('../../../kb/dist-json/' + path + '.json', import.meta.url),
        'utf8',
      ),
    );
  }
  const admin = bundle('admin/vedic'),
    text = new Set<string>();
  const add = (value: unknown) => {
    if (typeof value === 'string') text.add(value);
  };
  if (study) {
    const copy = (family: string, key: string) =>
      admin.resources['vedic/avasthas/' + family + '.yaml'].copy[key]?.[locale];
    for (const row of Object.values(result.grahas)) {
      for (const [key, hit] of Object.entries(row.deeptadi.value))
        if (hit === true) add(copy('deeptadi', key));
      if (row.jagradadi.value) add(copy('jagradadi', row.jagradadi.value));
    }
  }
  if (
    approved.has(id) &&
    Object.values(result.grahas).some((row) => row.baladi.value !== null)
  ) {
    const key =
      bundle('public/vedic').readings[admin.rules[id].public_key]?.user_text;
    add(bundle('public/locales/' + locale).messages[key]);
  }
  return [...text];
}
