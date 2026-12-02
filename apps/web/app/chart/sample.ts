import type { catalogue } from '@bhava360/i18n';
export type Copy = ReturnType<typeof catalogue>;

// Frozen placements for the Chart design fixture. The perimeter runs clockwise.
export const houses = [
  { sign: 'Pisces', n: 11, row: 1, col: 1 },
  { sign: 'Aries', n: 12, row: 1, col: 2 },
  { sign: 'Taurus', n: 1, row: 1, col: 3 },
  { sign: 'Gemini', n: 2, row: 1, col: 4 },
  { sign: 'Cancer', n: 3, row: 2, col: 4 },
  { sign: 'Leo', n: 4, row: 3, col: 4 },
  { sign: 'Virgo', n: 5, row: 4, col: 4 },
  { sign: 'Libra', n: 6, row: 4, col: 3 },
  { sign: 'Scorpio', n: 7, row: 4, col: 2 },
  { sign: 'Sagittarius', n: 8, row: 4, col: 1 },
  { sign: 'Capricorn', n: 9, row: 3, col: 1 },
  { sign: 'Aquarius', n: 10, row: 2, col: 1 },
] as const;
export const planets = [
  ['Sun', 9],
  ['Moon', 10],
  ['Mars', 6],
  ['Mercury', 8],
  ['Jupiter', 11],
  ['Venus', 9],
  ['Saturn', 12],
  ['Rahu', 3],
  ['Ketu', 9],
] as const;
export const strengths = ['Friends', 'Drive', 'Learn'] as const;
export const profiles = ['Asha', 'Ravi', 'Meera', 'Kabir', 'Dev'].map(
  (name) => ({ id: name, name }),
);
export function houseLabel(c: Copy, n: (typeof houses)[number]['n']) {
  return c.chartHouseN.replace('{n}', c[`chartOrdinal${n}`]);
}
