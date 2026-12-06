import { calendarDate, resolveBirth } from '@bhava360/core';
import { glossaryTerm } from '@bhava360/interpretation';
import type { Locale } from '@bhava360/i18n';
import type { PhrasingPort } from '@bhava360/ai';
import { brandsCatalogue } from '../../../../packages/i18n/src/brands';
import { brandCatalogue, brandModels, type BrandCategory, type BrandGroup } from './brands-data';
import { namingSounds } from './baby-names';
import { invalid } from './common';
import type { HomeProfile } from './home';
import { homePhrasing } from './home-phrasing';
import { factsCache } from './facts-cache';
import { getVedicEngine } from './runtime';

const natalFacts = factsCache<ReturnType<Awaited<ReturnType<typeof getVedicEngine>>['computeFacts']>>(128);

export const brandsReadingId = 'vedic.muhurta.check-big-decision-muhurta-tara-support';
const groups = { support: 'good', neutral: 'neutral', caution: 'skip' } as const;
const unsupportedProse = /\b(?:could|might|unlucky|bad|inauspicious|score|percentage|percent|count(?:s|ed|ing)?|formula|tara)\b|ಎಣಿಕೆ|%|ಗಣನೆ|ಅಶುಭ|गणना|गिनती|अशुभ/iu;
const signs = [
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
] as const;

// Roman spellings vary by language. Normalize openings without an exact
// namakshar to their closest table syllable. Ties use the first table entry.
const soundAliases: Readonly<Record<string, string>> = {
  Sko: 'Ko', Jee: 'Ji', Hyun: 'Hi', Em: 'E', Bi: 'Bhi', Mer: 'Me', Au: 'O',
  Wan: 'Va', Shao: 'Sha', Goo: 'Gu', Ba: 'Bha', Blu: 'Lu', Kro: 'Ro',
  El: 'E', Ste: 'Te', Ai: 'A', Fa: 'Pha', She: 'Sha', Hai: 'Ha',
  Cre: 'Re', Ex: 'E', Ca: 'Ka',
};

function starForSound(sound: string) {
  const opening = (soundAliases[sound] ?? sound).toLowerCase();
  return Object.entries(namingSounds()).find(([, sounds]) =>
    sounds.some(syllable => opening.startsWith(syllable.toLowerCase())),
  )?.[0];
}

export async function buildBrands(
  profile: HomeProfile,
  category: BrandCategory,
  locale: Locale,
  approvedRules: ReadonlySet<string>,
  enabled: boolean,
  environment: string,
  pin: string | null,
  now = new Date(),
  phrasingPort?: PhrasingPort,
) {
  const { timeZone } = profile;
  let instantUtc = now.toISOString();
  if (pin !== null) {
    if (environment !== 'test' || !/^\d{4}-\d{2}-\d{2}$/.test(pin)) return invalid();
    try {
      instantUtc = resolveBirth(pin, '12:00', timeZone);
    } catch {
      return invalid();
    }
  }
  const localDate = calendarDate({ instantUtc, timeZone });
  const meta = { profileId: profile.id, name: profile.name, city: profile.city, timeZone, instantUtc, localDate, category };
  if (!enabled) return { ...meta, feed: null };

  const vedic = await getVedicEngine();
  const { latitude, longitude, birthInstantUtc, timePrecision } = profile;
  const natal = { latitude, longitude, birthInstantUtc, timePrecision, timeZone };
  const { grahas, lagna } = await natalFacts([profile.id, natal], () => vedic.computeFacts(natal));
  const birthStar = grahas.moon.nakshatra;
  const approved = new Set(approvedRules);
  if (environment === 'test') approved.add(brandsReadingId);
  function groupForSound(sound: string) {
    const star = starForSound(sound);
    const direction = star && approved.has(brandsReadingId)
      ? vedic.compareBirthStar(birthStar, 'vedic.nakshatras.' + star) : null;
    const group: BrandGroup | null = direction ? groups[direction] : null;
    return group;
  }
  const rows = brandCatalogue[category].map(({ row }) => ({ row, group: groupForSound(row[1]) }));
  const { text } = brandsCatalogue(locale);
  const introCopy = rows.some(row => row.group !== null) ? text('brandsLiveIntro') : null;
  const intro = await homePhrasing(phrasingPort, profile.id, localDate, 'brands', locale, 'plain-home')(
    'intro', introCopy ? [introCopy] : [],
    { areaLabels: [] },
  );
  const aiLine = intro.aiLine && !unsupportedProse.test(intro.aiLine) ? intro.aiLine : null;
  const sign = (index: number) => glossaryTerm(signs[index], locale);
  return {
    ...meta,
    feed: {
      birthStar: glossaryTerm(birthStar.id.replace('vedic.nakshatras.', ''), locale) ?? birthStar.name,
      rising: lagna ? sign(lagna.sign) : null,
      moon: sign(grahas.moon.sign),
      birthInstantUtc: profile.birthInstantUtc,
      timePrecision: profile.timePrecision,
      rows,
      models: category === 'cars' ? brandModels : null,
      intro: aiLine ?? introCopy,
      aiLine,
    },
  };
}

export type BrandsDTO = Awaited<ReturnType<typeof buildBrands>>;
