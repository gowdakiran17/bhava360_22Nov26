import en from './en.json';
import kn from './kn.json';
import hi from './hi.json';

import areasEn from './areas/en.json';
import areasKn from './areas/kn.json';
import areasHi from './areas/hi.json';

// All Life areas Kannada and Hindi copy is draft pending native review.
export const areasNativeReview = { kn: 'draft', hi: 'draft' } as const;

export const catalogues = {
  en: { ...en, ...areasEn },
  kn: { ...kn, ...areasKn } satisfies Record<keyof (typeof en & typeof areasEn), string>,
  hi: { ...hi, ...areasHi } satisfies Record<keyof (typeof en & typeof areasEn), string>,
};
export type Locale = keyof typeof catalogues;
export const nativeReview = { kn: 'pending', hi: 'pending' } as const;

export function catalogue(language: string): typeof catalogues.en {
  return language === 'kn' || language === 'hi' ? catalogues[language] : catalogues.en;
}

export { dashaCatalogue } from './dasha';
