import type { catalogue } from '@bhava360/i18n';
import type { ChartDTO } from '../../../api/src/consumer/chart';
import type { Grade } from './grade';

export type Copy = ReturnType<typeof catalogue>;
type Facts = NonNullable<ChartDTO['chart']>;
type Sign = Facts['houses'][number]['sign']['key'];
type Planet = Facts['placements'][number]['key'];

export const strengthTiles = ['Friends', 'Drive', 'Learn'] as const;
export const cells = [
  { sign: 'Pisces', row: 1, col: 1 },
  { sign: 'Aries', row: 1, col: 2 },
  { sign: 'Taurus', row: 1, col: 3 },
  { sign: 'Gemini', row: 1, col: 4 },
  { sign: 'Cancer', row: 2, col: 4 },
  { sign: 'Leo', row: 3, col: 4 },
  { sign: 'Virgo', row: 4, col: 4 },
  { sign: 'Libra', row: 4, col: 3 },
  { sign: 'Scorpio', row: 4, col: 2 },
  { sign: 'Sagittarius', row: 4, col: 1 },
  { sign: 'Capricorn', row: 3, col: 1 },
  { sign: 'Aquarius', row: 2, col: 1 },
] as const satisfies readonly { sign: Sign; row: number; col: number }[];

const ordinals = [
  'chartOrdinal1',
  'chartOrdinal2',
  'chartOrdinal3',
  'chartOrdinal4',
  'chartOrdinal5',
  'chartOrdinal6',
  'chartOrdinal7',
  'chartOrdinal8',
  'chartOrdinal9',
  'chartOrdinal10',
  'chartOrdinal11',
  'chartOrdinal12',
] as const;
export const ordinal = (c: Copy, n: number) => c[ordinals[n - 1]];
export const houseLabel = (c: Copy, n: number | null) =>
  n === null ? c.chartAddBirthTime : c.chartHouseN.replace('{n}', ordinal(c, n));

export type HouseNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export function houseReflection(c: Copy, n: number) {
  return c[`chartHouseReflection${n as HouseNumber}`];
}

export function houseTitle(c: Copy, n: number | null) {
  return n === null ? houseLabel(c, n) : n === 10 ? c.chartHouseTitle : houseLabel(c, n) + ' · ' + c[`chartHouseTheme${n as HouseNumber}`];
}

export type KundaliData = {
  houses: Partial<Record<Sign, { n: number | null; label: string }>>;
  gridHelp: string;
  planets: {
    key: Planet;
    name: string;
    sign: string;
    signKey?: Sign;
    house: number | null;
    motion: string | null;
  }[];
};

export type ChartData = Omit<KundaliData, 'planets' | 'houses'> & {
  identity: { value: string; text: string }[];
  aiLine: string | null;
  identityNote?: string;
  missingBirthTime?: boolean;
  houses: Partial<Record<Sign, { n: number; label: string }>>;
  careerDivision?: KundaliData & { text: string | null };
  homeDivision?: KundaliData & { text: string | null };
  childrenDivision?: KundaliData & { text: string | null };
  navamsa?: KundaliData & { text: string | null };
  planets: (KundaliData['planets'][number] & { text: string })[];
  strengths: {
    key: (typeof strengthTiles)[number];
    grade: Grade | null;
    label?: string;
    text: string;
    caption: string;
  }[];
  periods: {
    ribbon: { name: string; current: boolean }[];
    years: (string | number)[];
    chapter: [string, string, string];
    next: [string, string, string][];
  };
  details:
    | 'sample'
    | {
        planets?: Partial<Record<Planet, PlanetDetail>>;
        houses?: Partial<Record<number, HouseDetail>>;
        venus: PlanetDetail;
        career: HouseDetail;
      };
};

export type PlanetDetail = {
  heading: string;
  intro: string;
  sign: string;
  house: string;
  with: string;
  text: string;
  bring?: string[];
  active?: string;
};

export type HouseDetail = {
  sign: string;
  occupants: string;
  star?: string;
  ruler: string;
  rulerPlacement?: string;
  text: string;
  tone?: Grade;
};
