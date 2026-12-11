import { glossaryTerm } from '@bhava360/interpretation';
import type { Locale } from '@bhava360/i18n';
import { brandsCatalogue } from '../../../../packages/i18n/src/brands';
import { namingSounds } from './naming-sounds';
import type { BrandRow } from './brands-data';
import { carBrandNakshatras } from './car-brand-nakshatra';

// Roman spellings vary by language. Normalize openings without an exact
// namakshar to their closest table syllable. Ties use the first table entry.
const soundAliases: Readonly<Record<string, string>> = {
  Sko: 'Ko', Jee: 'Ji', Hyun: 'Hi', Em: 'E', Bi: 'Bhi', Mer: 'Me', Au: 'O',
  Wan: 'Va', Shao: 'Sha', Goo: 'Gu', Ba: 'Bha', Blu: 'Lu', Kro: 'Ro',
  El: 'E', Ste: 'Te', Ai: 'A', Fa: 'Pha', She: 'Sha',
};

export function starForSound(sound: string) {
  const opening = (soundAliases[sound] ?? sound).toLowerCase();
  for (const [star, syllables] of Object.entries(namingSounds())) {
    const index = syllables.findIndex(syllable => opening.startsWith(syllable.toLowerCase()));
    if (index !== -1) return { star, pada: index + 1 };
  }
  return null;
}

export function resolveCarNakshatra([, sound, slug]: BrandRow) {
  if (slug && Object.hasOwn(carBrandNakshatras, slug)) {
    const { star, pada } = carBrandNakshatras[slug as keyof typeof carBrandNakshatras];
    return { star, pada };
  }
  return starForSound(sound);
}

export function carNakshatraName(star: string, locale: Locale) {
  if (star === 'shatabhisha') return brandsCatalogue(locale).text('brandsV3Shatabhisha');
  const label = glossaryTerm(star, locale);
  // Use the glossary directly once its Kannada spelling is corrected.
  if (star === 'uttara-phalguni' && locale === 'kn' && label === 'ಉತ್ತರಫಲ್ಗುನೀ') {
    return brandsCatalogue(locale).common.namesUttaraPhalguni;
  }
  return star === 'dhanishta'
    ? brandsCatalogue(locale).text('brandsDhanishtha')
    : label ?? star;
}
