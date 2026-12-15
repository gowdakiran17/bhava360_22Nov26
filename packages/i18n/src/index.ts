import statesEn from './global-states/en.json';
import statesKn from './global-states/kn.json';
import statesHi from './global-states/hi.json';
// TODO-native-review: Review the Kannada and Hindi global state strings.
export { chartToolsCatalogue } from './chart-tools';
export { clockFormatter, formatCivilClock } from './clock';
import homeStoryEn from './home-story/en.json';
import homeStoryKn from './home-story/kn.json';
import homeStoryHi from './home-story/hi.json';
import compatibilityFamilyEn from './compat-family/en.json';
import compatibilityFamilyKn from './compat-family/kn.json';
import compatibilityFamilyHi from './compat-family/hi.json';
import onboardingHi from './onboarding/hi.json';
import onboardingKn from './onboarding/kn.json';
import onboardingEn from './onboarding/en.json';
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
import { withCompatibility } from './compat';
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
import { planningDates } from './planning-dates';

import reportsEn from './reports/en.json';
import reportsKn from './reports/kn.json';
import reportsHi from './reports/hi.json';

import planningPanchangEn from './planning-panchang/en.json';
import planningPanchangKn from './planning-panchang/kn.json';
import planningPanchangHi from './planning-panchang/hi.json';
import planningPlannerEn from './planning-planner/en.json';
import planningPlannerKn from './planning-planner/kn.json';
import planningPlannerHi from './planning-planner/hi.json';
import planningFestivalsEn from './planning-festivals/en.json';
import planningFestivalsKn from './planning-festivals/kn.json';
import planningFestivalsHi from './planning-festivals/hi.json';
import { legalCopy } from './legal';
export { legalNativeReview, legalNotice } from './legal';

// TODO-native-review: Kannada and Hindi onboarding drafts.
export const onboardingNativeReview = { kn: 'pending', hi: 'pending' } as const;

// Kannada and Hindi Life areas and Planning copy is draft pending native review.
export const areasNativeReview = { kn: 'draft', hi: 'draft' } as const;

// TODO-native-review: Kannada and Hindi Baby Names report copy.
export const babyNamesReportNativeReview = { kn: 'pending', hi: 'pending' } as const;

// TODO-native-review: Compatibility and Family Kannada and Hindi drafts.
const baseCatalogues = {
  en: { ...en, ...statesEn, ...homeStoryEn, ...onboardingEn, ...compatibilityFamilyEn, ...areasEn, ...transitsEn, ...chartTransitsEn, ...chartPeriodsEn, ...chartReadingEn, ...askEn, ...reportsEn, ...planningPanchangEn, ...planningPlannerEn, ...planningFestivalsEn, ...planningDates.en, ...meHomeMoreEn, ...legalCopy.en },
  kn: { ...kn, ...statesKn, ...homeStoryKn, ...onboardingKn, ...compatibilityFamilyKn, ...areasKn, ...transitsKn, ...chartTransitsKn, ...chartPeriodsKn, ...chartReadingKn, ...askKn, ...reportsKn, ...planningPanchangKn, ...planningPlannerKn, ...planningFestivalsKn, ...planningDates.kn, ...meHomeMoreKn, ...legalCopy.kn } satisfies Record<keyof (typeof en & typeof homeStoryEn & typeof onboardingEn & typeof compatibilityFamilyEn & typeof areasEn & typeof transitsEn & typeof chartReadingEn & typeof chartPeriodsEn & typeof chartTransitsEn & typeof askEn & typeof reportsEn & typeof planningPanchangEn & typeof planningPlannerEn & typeof planningFestivalsEn & typeof planningDates.en & typeof meHomeMoreEn & typeof legalCopy.en), string>,
  hi: { ...hi, ...statesHi, ...homeStoryHi, ...onboardingHi, ...compatibilityFamilyHi, ...areasHi, ...transitsHi, ...chartTransitsHi, ...chartPeriodsHi, ...chartReadingHi, ...askHi, ...reportsHi, ...planningPanchangHi, ...planningPlannerHi, ...planningFestivalsHi, ...planningDates.hi, ...meHomeMoreHi, ...legalCopy.hi } satisfies Record<keyof (typeof en & typeof homeStoryEn & typeof onboardingEn & typeof compatibilityFamilyEn & typeof areasEn & typeof transitsEn & typeof chartReadingEn & typeof chartPeriodsEn & typeof chartTransitsEn & typeof askEn & typeof reportsEn & typeof planningPanchangEn & typeof planningPlannerEn & typeof planningFestivalsEn & typeof planningDates.en & typeof meHomeMoreEn & typeof legalCopy.en), string>,
};
export const catalogues = withCompatibility(baseCatalogues);
export type Locale = keyof typeof catalogues;
// TODO-native-review: Kannada and Hindi Admin strings are translation drafts.
export const adminNativeReview = { kn: 'pending', hi: 'pending' } as const;

// Kannada and Hindi Transits strings are drafts pending native review.
// TODO-native-review: Ask and Practices frame copy in Kannada and Hindi.
export const askPracticesNativeReview = { kn: 'pending', hi: 'pending' } as const;
export const homeStoryNativeReview = { kn: 'pending', hi: 'pending' } as const;
export const nativeReview = { kn: 'pending', hi: 'pending' } as const;

export function catalogue(language: string): typeof catalogues.en {
  return language === 'kn' || language === 'hi' ? catalogues[language] : catalogues.en;
}

export { dashaCatalogue } from './dasha';
export { chartDivisionCatalogue } from './chart-division';

export { festivalNameKeys, mergeFestivalEntries } from './planning-festivals/names';
export { brandsNamesCopy } from './brands-names';
export { decisionsPremiumCatalogue, type DecisionsPremiumKey } from './decisions-premium';
export { notificationsCatalogue } from './notifications';
export { chartDetailsCatalogue } from './chart-details';

export { homeAreaTopics, isHomeArea, validHomeInterests, type HomeArea, type HomeInterests } from './home-areas';

export { accountPremiumCopy, accountPremiumNativeReview } from './account-premium';

export { solarLabels } from './solar-labels';
export { horaryCopy, horaryQuestion, type HoraryTopic } from './horary';
