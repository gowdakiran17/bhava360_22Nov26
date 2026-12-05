import en from './en.json';
import kn from './kn.json';
import hi from './hi.json';

const catalogues = { en, kn, hi } satisfies Record<string, Record<keyof typeof en, string>>;

export function notificationsCatalogue(locale: keyof typeof catalogues): typeof en {
  return catalogues[locale];
}
