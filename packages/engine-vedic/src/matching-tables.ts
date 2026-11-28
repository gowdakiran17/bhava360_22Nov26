import type { Catalogue } from './catalogue';
import { resource, rule, mod } from './strength-chart';

export interface MoonState {
  sign: number;
  star: number;
  pada: number;
  secondHalf: boolean;
}
export function moonState(longitude: number): MoonState {
  const q = Math.floor((longitude * 3) / 10);
  return {
    sign: Math.floor(longitude / 30) + 1,
    star: Math.floor(q / 4) + 1,
    pada: (q % 4) + 1,
    secondHalf: longitude % 30 >= 15,
  };
}
type Groups = Record<string, number[]>;
function group(groups: Groups, star: number) {
  const match = Object.keys(groups).find((k) => groups[k].includes(star));
  if (match === undefined) throw new Error('Missing matching star class');
  return match;
}
export function matchingTables(kb: Catalogue) {
  const north = resource(kb, 'matching/north-profile');
  const south = resource(kb, 'matching/south-profile').factors;
  const factor = (id: string) => rule(kb, 'matching.' + id).matching;
  const nadi = factor('nadi');
  const lord = (s: MoonState): number =>
    factor('graha-maitri').sign_lord[s.sign - 1];
  const gana = (s: MoonState): number =>
    north.gana_stars.findIndex((stars: number[]) => stars.includes(s.star));
  const yoni = (s: MoonState): number => north.matrixes.yoni_star[s.star - 1];
  const varna = (s: MoonState): number =>
    factor('varna').sign_class[s.sign - 1];
  const vashya = (s: MoonState): number =>
    factor('vashya').sign_half_classes[s.sign - 1][Number(s.secondHalf)];
  const channel = (s: MoonState): number =>
    nadi.class_order.indexOf(group(nadi.stars, s.star));
  const count = (a: number, b: number, cycle: number) => 1 + mod(b - a, cycle);
  function friendly(a: MoonState, b: MoonState) {
    const x = north.lord_order[lord(a)],
      y = north.lord_order[lord(b)];
    const friends = (g: string): string[] =>
      rule(kb, 'planets.' + g).graha.natural_friendships.friends;
    return x === y || (friends(x).includes(y) && friends(y).includes(x));
  }
  function northern(a: MoonState, b: MoonState) {
    const matrix = north.matrixes,
      tara = factor('tara').remainder_points;
    return {
      varna: Number(matrix.varna[varna(a)][varna(b)]),
      vashya: Number(matrix.vashya[vashya(a)][vashya(b)]),
      tara:
        Number(tara[count(a.star, b.star, 27) % 9]) +
        Number(tara[count(b.star, a.star, 27) % 9]),
      yoni: Number(matrix.yoni[yoni(a)][yoni(b)]),
      'graha-maitri': Number(matrix.lord_friendship[lord(a)][lord(b)]),
      gana: Number(matrix.gana[gana(a)][gana(b)]),
      bhakoot: Number(
        factor('bhakoot').sign_pair_points[a.sign - 1][b.sign - 1],
      ),
      nadi: Number(nadi.points[channel(a)][channel(b)]),
    };
  }
  function southern(a: MoonState, b: MoonState) {
    const forward = count(a.star, b.star, 27);
    const paired = (pairs: number[][], x: number, y: number) =>
      pairs.some(([i, j]) => (i === x && j === y) || (j === x && i === y));
    const agreement = {
      dina: Boolean(south.dina.inclusive_remainders.includes(forward % 9)),
      gana: Boolean(south.gana.accepted[gana(a)][gana(b)]),
      mahendra: Boolean(south.mahendra.inclusive_counts.includes(forward)),
      'stree-deergha': forward > south['stree-deergha'].inclusive_count_above,
      yoni: !paired(south.yoni.enemy_pairs, yoni(a), yoni(b)),
      rashi: Boolean(
        south.rashi.inclusive_counts.includes(count(a.sign, b.sign, 12)),
      ),
      'rashi-lord': friendly(a, b),
      vashya: Boolean(
        south.vashya.column_signs_by_row[a.sign - 1].includes(b.sign),
      ),
      rajju:
        group(south.rajju.stars, a.star) !== group(south.rajju.stars, b.star),
      vedha: !paired(south.vedha.mutual_obstructions, a.star, b.star),
    };
    const partial: string[] = [];
    if (gana(a) !== gana(b) && north.gana_order[gana(b)] === 'rakshasa')
      partial.push('gana');
    if (a.sign === b.sign) partial.push('rashi');
    if (!agreement['rashi-lord']) partial.push('rashi-lord');
    return { agreement, partial };
  }
  return { northern, southern, friendly, vashya };
}
