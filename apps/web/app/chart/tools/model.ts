import { catalogue, chartToolsCatalogue, type Locale } from '@bhava360/i18n';
import type { Band, Planet, ToolData, ToolView } from '../../../../api/src/consumer/chart-tool-types';
import { ordinal, houseLabel, type HouseNumber } from '../model';

export const planetNames = {
  sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter',
  venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu',
} as const;
export const signs = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
] as const;

type Row = { key: string | number; title: string; line?: string; label?: string; tone?: Band };
export type ToolDisplay = { title: string; intro?: string; rows: Row[]; foot?: string; practice?: { title: string; line: string } };

export function toolTitle(view: ToolView, locale: Locale) {
  const t = chartToolsCatalogue(locale);
  return { reading: t.readingTitle, yogas: t.yogasTitle, doshas: t.doshas, strength: t.strength, ashtakavarga: t.support }[view];
}

export function chartToolDisplay(view: ToolView, data: ToolData[ToolView], locale: Locale): ToolDisplay {
  const c = catalogue(locale);
  const t = chartToolsCatalogue(locale);
  const theme = (n: number) => n === 10 ? t.workTheme : n === 11 ? t.gainsTheme : n === 12 ? t.restTheme
    : c[`chartHouseTheme${n as HouseNumber}`].toLocaleLowerCase(locale);
  const name = (planet: Planet) => c[`chart${planetNames[planet]}`];
  const title = toolTitle(view, locale);
  switch (view) {
    case 'reading': return { title, rows: (data as ToolData['reading']).map(p => ({
      key: p.planet,
      title: [name(p.planet), c[`chart${signs[p.sign - 1]}`], p.house && houseLabel(c, p.house)].filter(Boolean).join(' · '),
      line: p.line ?? c.chartReadingUnavailable,
    })) };
    case 'yogas': return { title, intro: t.yogasIntro, foot: t.yogasFoot, rows: (data as ToolData['yogas']).map(row => ({
      key: row.kind, title: t[row.kind], label: c.supportive, tone: 'supported',
      line: row.kind === 'durudhara' ? t.durudharaLine : row.house
        ? t.jupiterHouse.replace('{house}', houseLabel(c, row.house).toLocaleLowerCase(locale)).replace('{theme}', theme(row.house))
        : undefined,
    })) };
    case 'doshas': {
      const source = data as ToolData['doshas'];
      return { title, intro: t.doshasIntro,
        rows: source.filter(row => row.kind !== 'sunKetu' || (row.present && row.house)).map(row => ({
          key: row.kind,
          title: row.kind === 'sunKetu' ? t.sunKetu.replace('{house}', ordinal(c, row.house!)) : t[row.kind],
          line: row.present === null ? c.chartReadingUnavailable : !row.present ? t.absentLine
            : row.kind === 'sunKetu' ? t.pitruLine : t.patternNote,
          label: row.present === null ? undefined : row.present ? t.note : t.absent,
          tone: row.present === false ? 'supported' : 'steady',
        })),
        practice: source.some(row => row.kind === 'sunKetu' && row.present && row.house)
          ? { title: t.practice, line: t.practiceLine } : undefined,
      };
    }
    case 'strength': return { title, intro: t.strengthIntro, foot: t.strengthFoot, rows: (data as ToolData['strength']).map(row => ({
      key: row.planet, title: name(row.planet), tone: row.band ?? undefined,
      line: row.dignity ? t[row.dignity] : row.band === 'steady' ? c.steady : undefined,
      label: row.band ? { supported: c.chartStrong, steady: c.steady, lighter: t.needsSupport }[row.band] : undefined,
    })) };
    case 'ashtakavarga': return { title, intro: t.supportIntro, foot: t.supportFoot, rows: (data as ToolData['ashtakavarga']).map(row => ({
      key: row.house, title: ordinal(c, row.house) + ' · ' + theme(row.house), tone: row.band,
      label: { supported: t.wellSupported, steady: c.steady, lighter: t.lighterSupport }[row.band],
    })) };
  }
}

export function chartToolLinks(locale: Locale, period?: string) {
  const c = catalogue(locale);
  const t = chartToolsCatalogue(locale);
  return {
    tiles: [
      ['/chart', c.chartCenter, t.birthCaption, 'career'],
      ['/chart/reading', c.datesLiveReading, t.readingCaption, 'learning'],
      ['/chart/details', c.moreLaneHouses, t.housesCaption, 'family-home'],
      ['/chart/dasha', t.periods, period ?? c.chartReadingUnavailable, 'money'],
      ['/chart/yogas', t.yogas, t.patterns, 'love-marriage'],
      ['/chart/transits', c.homeV13Transits, t.transitCaption, 'health'],
    ] as const,
    links: [
      ['/chart/doshas', t.doshas, t.doshaCaption],
      ['/chart/strength', t.strength, t.inWords],
      ['/chart/ashtakavarga', t.support, t.supportCaption],
      ['/chart/divisional', t.divisions, ''],
      ['/chart/planets', c.moreLanePlanets, ''],
      ['/chart/dasha/period', c.chartPeriods, ''],
      ['/chart/dasha/events', c.chartUpcomingPeriodChanges, ''],
      ['/chart/transits/sade-sati', c.transitsSade, ''],
      ['/chart/transits/saturn-ahead', c.transitsAhead, ''],
    ] as const,
  };
}
