import { catalogue, chartToolsCatalogue, type Locale } from '@bhava360/i18n';
import type { ChartDetailsDTO } from '../../../../api/src/consumer/chart-details';
import { starKeys } from '../../more/baby-names/copy';
import { chartDate } from '../live-display';
import { houseLabel } from '../model';

const signs = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
] as const;
const planetNames = {
  sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter',
  venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu',
} as const;

export function liveChartDetails({ feed, timeZone }: ChartDetailsDTO, locale: Locale) {
  if (!feed) return null;
  const c = catalogue(locale);
  const number = new Intl.NumberFormat(locale);
  const signLabel = (sign: number) => c[`chart${signs[sign - 1]}`];
  const planetLabel = (key: keyof typeof planetNames) => c[`chart${planetNames[key]}`];
  const starLabel = ({ nakshatra, pada }: { nakshatra: number; pada: number }) =>
    c[starKeys[nakshatra - 1]] + ' · ' + c.namesPada.replace('{n}', number.format(pada));
  return {
    planets: feed.planets.map(p => ({
      ...p,
      name: planetLabel(p.key),
      periodLabel: p.periodEnd ? chartToolsCatalogue(locale).periodUntil
        .replace('{planet}', planetLabel(p.key))
        .replace('{date}', chartDate(locale, timeZone, p.periodEnd, { month: 'short', year: 'numeric' })) : undefined,
      symbol: c[`chartAbbr${planetNames[p.key]}`],
      signLabel: signLabel(p.sign),
      houseLabel: houseLabel(c, p.house),
      star: starLabel(p),
      companions: p.companions.map(planetLabel),
    })),
    houses: feed.houses.map(h => ({
      number: h.number,
      name: houseLabel(c, h.number),
      sign: signLabel(h.sign),
      ruler: planetLabel(h.ruler.key),
      rulerHouse: h.ruler.house,
      rulerPlacement: [signLabel(h.ruler.sign), houseLabel(c, h.ruler.house)].join(' · '),
      occupants: h.occupants.map(planetLabel),
      aspects: h.aspects.map(planetLabel),
      star: starLabel(h.rulerStar),
      line: h.line,
      tone: h.tone,
    })),
  };
}

export type ChartDetailsDisplay = NonNullable<ReturnType<typeof liveChartDetails>>;
