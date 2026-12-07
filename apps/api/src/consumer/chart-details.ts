import { kbJson } from '@bhava360/core/kb-json';
import type { VedicFacts } from '@bhava360/engine-vedic';
import type { ToolData } from './chart-tool-types';
import { factsCache } from './facts-cache';
import type { Locale } from '@bhava360/i18n';
import { homeSentences, reading, validPhrasing } from '@bhava360/interpretation';
import { chartContext } from './chart-context';
import type { HomeProfile } from './home';
import { getVedicEngine } from './runtime';

type Planet = keyof VedicFacts['grahas'];
type Sign = { id: string; number: number; lord: Planet };
type Resources = {
  'vedic/signs/catalog.yaml': { signs: Sign[] };
  'vedic/aspects/full-graha.yaml': { inclusive_distances: Record<Planet, number[]> };
};
const planetKeys = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'] as const;

const chartFacts = factsCache<VedicFacts>(128);

export async function buildChartDetails(
  profile: HomeProfile,
  locale: Locale,
  approvedRules: ReadonlySet<string>,
  enabled: boolean,
  environment: string,
  pin: string | null,
  now = new Date(),
) {
  const { meta: { profileId, name, city, timeZone, localDate, instantUtc } } =
    chartContext(profile, locale, environment, pin, now, 'chart-details');
  const meta = { profileId, name, city, timeZone, localDate };
  if (!enabled) return { ...meta, feed: null };

  const { latitude, longitude, birthInstantUtc, timePrecision } = profile;
  const natal = { latitude, longitude, birthInstantUtc, timePrecision, timeZone };
  const chartEngine = await getVedicEngine();
  const { lagna, grahas } = await chartFacts([profileId, natal], () => chartEngine.computeFacts(natal));
  const strength = chartEngine.computeStrength({ ...natal, periodInstantUtc: instantUtc });
  const strengths = strength.public;
  const at = Date.parse(instantUtc);
  const major = chartEngine.computeVimshottari(natal).timeline?.find(period =>
    Date.parse(period.startUtc) <= at && at < Date.parse(period.endUtc));
  const { resources } = kbJson<{ resources: Resources }>('admin/vedic');
  const { signs } = resources['vedic/signs/catalog.yaml'];
  const distances = resources['vedic/aspects/full-graha.yaml'].inclusive_distances;
  const approved = new Set(approvedRules);

  function text(id: string) {
    if (environment === 'test') approved.add(id);
    if (!approved.has(id)) return null;
    return homeSentences(reading('vedic', id, locale) ?? '', locale).find(
      line => (locale !== 'en' || /\b(?:may|can)\b/i.test(line)) &&
        validPhrasing(line, line, locale, []),
    ) ?? null;
  }

  const planets = planetKeys.map(key => {
    const p = grahas[key];
    const label = strength.admin.dignity[key];
    const dignity: ToolData['strength'][number]['dignity'] = label === 'own-sign' || label === 'moolatrikona' ? 'own'
      : label === 'mitra' || label === 'adhi-mitra' ? 'friend' : label === 'debilitation-sign' ? 'weak' : undefined;
    return {
      key,
      dignity,
      periodEnd: major?.lord === key ? major.endUtc : undefined,
      sign: p.sign,
      house: p.house,
      nakshatra: p.nakshatra.number,
      pada: p.pada,
      retrograde: p.retrograde,
      companions: planetKeys.filter(other => other !== key && grahas[other].sign === p.sign),
      signLine: text(`vedic.planets-in-signs.${key}-${signs[p.sign - 1].id}`),
      houseLine: p.house === null ? null : text(`vedic.planets-in-houses.${key}-house-${p.house}`),
      tone: strengths.planets[key]?.tone ?? null,
    };
  });
  const houses = lagna ? Array.from({ length: 12 }, (_, index) => {
    const number = index + 1;
    const { number: sign, lord: key } = signs[(lagna.sign - 1 + index) % 12];
    const ruler = grahas[key];
    return {
      number,
      sign,
      ruler: { key, sign: ruler.sign, house: ruler.house },
      occupants: planetKeys.filter(planet => grahas[planet].house === number),
      aspects: planetKeys.filter(planet => distances[planet].includes((sign - grahas[planet].sign + 12) % 12 + 1)),
      rulerStar: { nakshatra: ruler.nakshatra.number, pada: ruler.pada },
      line: ruler.house === null ? null : text(`vedic.house-lords.lord-${number}-in-house-${ruler.house}`),
      tone: strengths.houses?.[index]?.tone ?? null,
    };
  }) : [];

  return { ...meta, feed: { houses, planets } };
}

export type ChartDetailsDTO = Awaited<ReturnType<typeof buildChartDetails>>;
