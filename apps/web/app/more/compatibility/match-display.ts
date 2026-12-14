import { catalogue, type Locale } from '@bhava360/i18n';
import type { CompatibilityDTO } from '../../../../api/src/consumer/compatibility';
import type { LabelledTone } from './flow';
import { bandLabels, type MatchResult } from './match-view';

const tones = { natural: 'Supportive', good: 'Steady', care: 'Take care' } as const;
// Old on-device data predates explicit factor names.
const cachedOrder = ['varna', 'bhakoot', 'nadi', 'vashya', 'tara', 'yoni', 'graha-maitri', 'gana'] as const;

export function matchDisplay(data: CompatibilityDTO, locale: Locale): MatchResult {
  const c = catalogue(locale);
  const labels = bandLabels(locale);
  const { feed } = data;
  const bands: MatchResult['bands'] = {};
  let sameNadi: boolean | undefined;
  let temperament: NonNullable<CompatibilityDTO['feed']>['checks'][number]['temperament'];
  feed?.checks.forEach((check, index) => {
    const factor = check.factor ?? cachedOrder[index];
    if (!factor) return;
    if (factor === 'nadi') sameNadi = check.sameNadi;
    if (factor === 'gana') temperament = check.temperament;
    bands[factor] = {
      tone: tones[check.tone],
      summary: factor === 'nadi' && sameNadi ? c.matchNadiLine
        : factor === 'gana' && temperament?.heading ? c.matchGanaLine : check.sentence,
    };
  });
  const title = new Intl.ListFormat(locale, { style: 'short' }).format(data.partners.map(person => person.name));
  const tone: LabelledTone | undefined = feed?.tone && tones[feed.tone];
  return {
    title, tone, bands, sameNadi,
    ganaDetail: temperament?.description, ganaHeading: temperament?.heading,
    lead: tone === 'Supportive' ? c.matchWarm : tone && labels[tone],
    overview: feed?.overview === feed?.aiLine ? null : feed?.overview,
    aiLine: feed?.aiLine,
    missingTime: data.partners.some(person => person.timePrecision === 'unknown'),
    mars: feed?.additional && { tone: tones[feed.additional.tone], summary: feed.additional.sentence },
    ideas: [...new Set(feed?.ideas?.filter(idea => !idea.ai).map(idea => idea.sentence))]
      .filter(text => text !== feed?.overview && text !== feed?.aiLine && text !== feed?.additional?.sentence),
    western: feed?.western?.map(item => item && labels[tones[item.tone]]),
    numerology: feed?.numerology && labels[tones[feed.numerology.tone]],
  };
}
