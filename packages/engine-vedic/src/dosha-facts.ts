import { arc, distance, mod, planets } from './strength-chart';

export const natalDoshas = [
  'nodal-axis',
  'grahan',
  'shrapit',
  'guru-chandal',
  'pitru',
] as const;
export type NatalDosha = (typeof natalDoshas)[number];
type Body = 'sun' | 'moon' | 'saturn' | 'jupiter';
type Node = 'rahu' | 'ketu';
type Truth = boolean | null;
export interface DoshaSample {
  lon: Record<string, number>;
  sign: Record<string, number>;
  rising: number | null;
}
function any(values: Truth[]): Truth {
  return values.includes(true) || (values.includes(null) ? null : false);
}
function stable<T>(values: T[]): T | null {
  return values.every((value) => value === values[0]) ? values[0] : null;
}

export function natalDoshaFacts(samples: DoshaSample[], unknownTime: boolean) {
  const sign = (body: string) =>
    unknownTime && body === 'moon'
      ? null
      : stable(samples.map((s) => s.sign[body]));
  const rising = stable(samples.map((s) => s.rising));
  function pair(body: Body, node: Node) {
    const a = sign(body),
      b = sign(node);
    const shares = a === null || b === null ? null : a === b;
    const ninth =
      shares === null || rising === null || a === null
        ? null
        : shares && distance(a, rising) === 9;
    return {
      body,
      node,
      shares,
      ninth,
      'dosha.node.contact_within_one_degree': shares
        ? stable(samples.map((s) => arc(s.lon[body], s.lon[node]) <= 1))
        : shares,
    };
  }
  const luminaries = (['sun', 'moon'] as const).flatMap((g) => [
    pair(g, 'rahu'),
    pair(g, 'ketu'),
  ]);
  const saturn = [pair('saturn', 'rahu')],
    jupiter = [pair('jupiter', 'rahu'), pair('jupiter', 'ketu')];
  const axis = (strict: boolean) => {
    if (planets.some((g) => sign(g) === null) || sign('rahu') === null)
      return null;
    return stable(
      samples.map((s) =>
        planets.every((g) => {
          const angle = mod(s.lon[g] - s.lon.rahu);
          return strict ? angle > 0 && angle < 180 : angle <= 180;
        }),
      ),
    );
  };
  const facts = {
    'dosha.node.shares_sun': any(
      luminaries.filter((p) => p.body === 'sun').map((p) => p.shares),
    ),
    'dosha.node.shares_moon': any(
      luminaries.filter((p) => p.body === 'moon').map((p) => p.shares),
    ),
    'dosha.rahu.shares_saturn': saturn[0].shares,
    'dosha.node.shares_jupiter': any(jupiter.map((p) => p.shares)),
    'dosha.pitru.ninth_node_luminary': any(luminaries.map((p) => p.ninth)),
    'dosha.axis.confined': axis(false),
    'dosha.axis.strict_interior': axis(true),
  };
  const bound = {
    grahan: luminaries.filter((p) => p.shares),
    pitru: luminaries.filter((p) => p.ninth),
    shrapit: saturn.filter((p) => p.shares),
    'guru-chandal': jupiter.filter((p) => p.shares),
    'nodal-axis': [],
  };
  return { facts, bound };
}
