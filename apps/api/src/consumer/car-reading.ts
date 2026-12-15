export type CarBand = 'supportive' | 'steady' | 'take_care';
export type CarHit = 'lagna' | 'same_pada_cusp' | 'cusp' | 'planet' | 'sign';
export const carSigns = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
] as const;
export type CarSign = (typeof carSigns)[number];
export type CarPlanet = 'Sun' | 'Moon' | 'Mars' | 'Mercury' | 'Jupiter' | 'Venus' | 'Saturn' | 'Rahu' | 'Ketu';
export type CarPlacement = { planet: CarPlanet; sign: CarSign };
export type CarRuler = {
  planet: CarPlanet; house: number; sign: CarSign;
  condition: 'strong' | 'mixed' | 'strained';
};
export type CarConnection = {
  planet: CarPlanet; via?: CarPlanet; rules: number[];
};
export type CarRow = { placement?: { star: string; pada: number; sign: CarSign; house: number | null }; related?: readonly number[]; name: string; slug: string; band: CarBand | null; house: number | null; hit: CarHit | null; star: string };
export type CarCare = {
  planet: CarPlanet; house: number;
  why: 'enemy_sign' | 'debilitated' | 'two_malefics' | 'aspect' | 'lord_debilitated' | 'functional_malefic';
};
export type CarArea = { house: number; role: 'main' | 'planet' | 'lord' };
export type CarChart = {
  lagna: CarSign;
  placements: readonly CarPlacement[];
};
export type CarReading = {
  name: string;
  sound: string;
  alias: string | null;
  flavour: `vb.nk.${string}`;
  star: string;
  pada: number;
  sign: CarSign;
  lord: CarPlanet;
  activation: {
    houseRuler?: CarRuler;
    connections?: CarConnection[];
    related?: number[];
    band: CarBand;
    hit: CarHit;
    house: number;
    chart: CarChart;
    planets: readonly { planet: CarPlanet; house: number; pada: number; samePada: boolean }[];
    cusp: { house: number; pada: number; samePada: boolean } | null;
    lord: { planet: CarPlanet; house: number; sign: CarSign; rules: number[];
      via: { planet: CarPlanet; rules: number[] } | null };
    gateDetail: { venus: { house: number; sign: CarSign }; fourthLord: { planet: CarPlanet; house: number }; contacts: readonly { planet: CarPlanet; placement: 'venus_sign' | 'near_venus' | 'fourth' }[] };
    care: CarCare[];
    areas: CarArea[];
    lordHouses: readonly number[];
    venusHouse: number;
    gate: 'comfortable' | 'steady' | 'gentle';
    careHouses: readonly number[];
  } | null;
};

export function carHouse(sign: CarSign, lagna: CarSign) {
  return (carSigns.indexOf(sign) - carSigns.indexOf(lagna) + 12) % 12 + 1;
}
