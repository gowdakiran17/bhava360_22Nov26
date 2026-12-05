import { meHomeMoreEn, meHomeMoreKn, meHomeMoreHi } from './me-home-more';
import chartReadingEn from './chart-reading/en.json';
import chartReadingKn from './chart-reading/kn.json';
import chartReadingHi from './chart-reading/hi.json';
import chartPeriodsEn from './chart-periods/en.json';
import chartPeriodsKn from './chart-periods/kn.json';
import chartPeriodsHi from './chart-periods/hi.json';
import chartTransitsEn from './chart-transits/en.json';
import chartTransitsKn from './chart-transits/kn.json';
import chartTransitsHi from './chart-transits/hi.json';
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

import reportsEn from './reports/en.json';
import reportsKn from './reports/kn.json';
import reportsHi from './reports/hi.json';

// All Life areas Kannada and Hindi copy is draft pending native review.
export const areasNativeReview = { kn: 'draft', hi: 'draft' } as const;

export const catalogues = {
  en: { ...en, ...areasEn, ...transitsEn, ...chartTransitsEn, ...chartPeriodsEn, ...chartReadingEn, ...askEn, ...reportsEn, ...meHomeMoreEn },
  kn: { ...kn, ...areasKn, ...transitsKn, ...chartTransitsKn, ...chartPeriodsKn, ...chartReadingKn, ...askKn, ...reportsKn, ...meHomeMoreKn } satisfies Record<keyof (typeof en & typeof areasEn & typeof transitsEn & typeof chartReadingEn & typeof chartPeriodsEn & typeof chartTransitsEn & typeof askEn & typeof reportsEn & typeof meHomeMoreEn), string>,
  hi: { ...hi, ...areasHi, ...transitsHi, ...chartTransitsHi, ...chartPeriodsHi, ...chartReadingHi, ...askHi, ...reportsHi, ...meHomeMoreHi } satisfies Record<keyof (typeof en & typeof areasEn & typeof transitsEn & typeof chartReadingEn & typeof chartPeriodsEn & typeof chartTransitsEn & typeof askEn & typeof reportsEn & typeof meHomeMoreEn), string>,
};
export type Locale = keyof typeof catalogues;
// Kannada and Hindi Transits strings are drafts pending native review.
export const nativeReview = { kn: 'pending', hi: 'pending' } as const;

export function catalogue(language: string): typeof catalogues.en {
  return language === 'kn' || language === 'hi' ? catalogues[language] : catalogues.en;
}

export { dashaCatalogue } from './dasha';
