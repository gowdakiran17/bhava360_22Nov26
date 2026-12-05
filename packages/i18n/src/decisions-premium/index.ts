import en from './en.json';
import kn from './kn.json';
import hi from './hi.json';

const copy = {
  en,
  kn: kn satisfies Record<keyof typeof en, string>,
  hi: hi satisfies Record<keyof typeof en, string>,
};

export type DecisionsPremiumKey = keyof typeof en;
export function decisionsPremiumCatalogue(locale: keyof typeof copy) {
  return copy[locale];
}
