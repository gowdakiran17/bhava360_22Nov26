import en from './en.json';
import kn from './kn.json';
import hi from './hi.json';

import transitsEn from './transits/en.json';
import transitsKn from './transits/kn.json';
import transitsHi from './transits/hi.json';

export const catalogues = {
  en: { ...en, ...transitsEn },
  kn: { ...kn, ...transitsKn },
  hi: { ...hi, ...transitsHi },
};
export type Locale = keyof typeof catalogues;
// Kannada and Hindi Transits strings are drafts pending native review.
export const nativeReview = { kn: 'pending', hi: 'pending' } as const;

export function catalogue(language: string): typeof catalogues.en {
  return language === 'kn' || language === 'hi' ? catalogues[language] : catalogues.en;
}
