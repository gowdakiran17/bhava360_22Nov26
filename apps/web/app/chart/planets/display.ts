import { catalogue, type Locale } from '@bhava360/i18n';
import type { ChartDTO } from '../../../../api/src/consumer/chart';
import { houseLabel } from '../model';

const tones = {
  Supportive: { grade: 'chartStrong', note: 'chartPlanetSupportiveNote' },
  Steady: { grade: 'steady', note: 'chartPlanetSteadyNote' },
  'Take care': { grade: 'takeCare', note: 'chartPlanetTakeCareNote' },
} as const;

export function livePlanets(data: ChartDTO, locale: Locale) {
  const c = catalogue(locale);
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  return (data.chart?.placements ?? []).map(p => {
    const tone = p.dignity?.tone && p.dignity.key
      ? { ...tones[p.dignity.tone], label: c[p.dignity.key] }
      : null;
    return {
      key: p.key,
      reading: p.text,
      name: p.name ?? c[`chartAbbr${p.key}`],
      sign: p.sign.name ?? c[`chartShort${p.sign.key}`],
      house: houseLabel(c, p.house),
      nakshatra: p.nakshatra,
      pada: number.format(p.pada),
      degree: p.degree ? `${number.format(p.degree.deg)}° ${number.format(p.degree.min)}′` : null,
      retrograde: p.retrograde,
      tone,
    };
  });
}
