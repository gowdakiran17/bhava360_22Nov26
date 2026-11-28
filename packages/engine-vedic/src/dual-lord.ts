/** Resolve a dual sign with the final comparison supplied by the selected method. */
export function dualLord(
  sign: number,
  usual: string,
  other: string,
  positions: Record<string, number>,
  rulers: readonly string[],
  connects: (a: number, b: number) => boolean,
  exalted: (body: string) => boolean,
  last: (body: string) => number,
) {
  if (positions[usual] === sign)
    return positions[other] === sign ? usual : other;
  if (positions[other] === sign) return usual;
  function rank(body: string) {
    const place = positions[body];
    const companions = Object.entries(positions).filter(
      ([g, s]) => g !== body && s === place,
    ).length;
    const support = ['jupiter', 'mercury', rulers[place]].filter((g) =>
      connects(positions[g], place),
    ).length;
    return [companions, support, Number(exalted(body)), place % 3, last(body)];
  }
  const a = rank(usual),
    b = rank(other),
    i = a.findIndex((value, j) => value !== b[j]);
  return i < 0 ? null : a[i] > b[i] ? usual : other;
}
