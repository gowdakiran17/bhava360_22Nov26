import en from './en.json';
import kn from './kn.json';
import hi from './hi.json';

export function chartDivisionCatalogue(locale: 'en' | 'kn' | 'hi'): typeof en {
  return { en, kn, hi }[locale];
}
