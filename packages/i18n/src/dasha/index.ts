import en from './en';
import kn from './kn';
import hi from './hi';

const dashaCatalogues = { en, kn, hi } satisfies Record<'en' | 'kn' | 'hi', typeof en>;

export function dashaCatalogue(locale: keyof typeof dashaCatalogues): typeof en {
  return dashaCatalogues[locale];
}
