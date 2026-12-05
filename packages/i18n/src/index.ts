import en from './en.json';
import kn from './kn.json';
import hi from './hi.json';

import areasEn from './areas/en.json';
import areasKn from './areas/kn.json';
import areasHi from './areas/hi.json';
import transitsEn from './transits/en.json';
import transitsKn from './transits/kn.json';
import transitsHi from './transits/hi.json';

import askEn from './ask/en.json';
import askKn from './ask/kn.json';
import askHi from './ask/hi.json';

// All Life areas Kannada and Hindi copy is draft pending native review.
export const areasNativeReview = { kn: 'draft', hi: 'draft' } as const;

export const catalogues = {
  en: { ...en, ...areasEn, ...transitsEn, ...askEn },
  kn: { ...kn, ...areasKn, ...transitsKn, ...askKn } satisfies Record<keyof (typeof en & typeof areasEn & typeof transitsEn & typeof askEn), string>,
  hi: { ...hi, ...areasHi, ...transitsHi, ...askHi } satisfies Record<keyof (typeof en & typeof areasEn & typeof transitsEn & typeof askEn), string>,
};
export type Locale = keyof typeof catalogues;
// Kannada and Hindi Transits strings are drafts pending native review.
export const nativeReview = { kn: 'pending', hi: 'pending' } as const;

export function catalogue(language: string): typeof catalogues.en {
  return language === 'kn' || language === 'hi' ? catalogues[language] : catalogues.en;
}

export { dashaCatalogue } from './dasha';
