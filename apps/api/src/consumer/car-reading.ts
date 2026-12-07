export type CarBand = 'supportive' | 'steady' | 'take_care';
export type CarHit = 'lagna' | 'same_pada_cusp' | 'cusp' | 'planet' | 'sign';
export const carSigns = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
] as const;
export type CarSign = (typeof carSigns)[number];
export type CarPlanet = 'Sun' | 'Moon' | 'Mars' | 'Mercury' | 'Jupiter' | 'Venus' | 'Saturn' | 'Rahu' | 'Ketu';
export type CarPlacement = { planet: CarPlanet; sign: CarSign };
export type CarRow = {
  name: string;
  slug: string;
  band: CarBand | null;
  placement?: { star: string; pada: number; sign: CarSign; house: number | null };
};
export type CarChart = {
  lagna: CarSign;
  placements: readonly CarPlacement[];
};
export type CarReading = {
  name: string;
  sound: string;
  star: string;
  pada: number;
  sign: CarSign;
  lord: CarPlanet;
  activation: {
    band: CarBand;
    hit: CarHit;
    house: number;
    chart: CarChart;
    planets: readonly { planet: CarPlanet; house: number }[];
    lordHouses: readonly number[];
    venusHouse: number;
    gate: 'comfortable' | 'steady' | 'gentle';
    careHouses: readonly number[];
  } | null;
};

export function carHouse(sign: CarSign, lagna: CarSign) {
  return (carSigns.indexOf(sign) - carSigns.indexOf(lagna) + 12) % 12 + 1;
}
