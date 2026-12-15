import { createVedicRelocationEngine, projectVedicRelocation, type VedicInput } from '@bhava360/engine-vedic';
import { catalogue, type Locale } from '@bhava360/i18n';
import { getSwissEphemeris } from './runtime';

const signs = [
  'chartAries', 'chartTaurus', 'chartGemini', 'chartCancer', 'chartLeo', 'chartVirgo',
  'chartLibra', 'chartScorpio', 'chartSagittarius', 'chartCapricorn', 'chartAquarius', 'chartPisces',
] as const;

export type CityCheckResponse = {
  profileId: string;
  feed: {
    city: string;
    name: string;
    withholdBirthTime: boolean;
    sameSign?: string;
    reading: string[];
  };
};

export async function buildCityCheck(
  profile: VedicInput & { id: string; name: string },
  destination: Pick<VedicInput, 'latitude' | 'longitude' | 'timeZone'> & { id: string; city: string },
  locale: Locale,
  approved: ReadonlySet<string>,
  enabled: boolean,
): Promise<CityCheckResponse> {
  const feed: CityCheckResponse['feed'] = {
    city: destination.city, name: profile.name,
    withholdBirthTime: profile.timePrecision === 'unknown', reading: [],
  };
  if (enabled && !feed.withholdBirthTime) {
    const engine = createVedicRelocationEngine(await getSwissEphemeris());
    const result = engine.computeFacts({ natal: profile, destinations: [destination], workLinked: true });
    const [relocated] = result.destinations;
    feed.withholdBirthTime = Boolean(relocated.withheld);
    if (relocated.lagna && !relocated['relocation.ascendant_changed']) {
      feed.sameSign = catalogue(locale)[signs[relocated.lagna.sign - 1]];
    }
    feed.reading = projectVedicRelocation(result, approved, locale).map(({ text }) => text);
  }
  return { profileId: profile.id, feed };
}
