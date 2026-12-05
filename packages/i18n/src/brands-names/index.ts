import en from './en.json';
import kn from './kn.json';
import hi from './hi.json';

const copy = { en, kn, hi } satisfies Record<string, Record<keyof typeof en, string>>;

export function brandsNamesCopy(locale: keyof typeof copy): typeof en {
  return copy[locale];
}
