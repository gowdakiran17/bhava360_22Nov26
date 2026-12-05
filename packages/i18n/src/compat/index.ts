import en from './en.json';
import kn from './kn.json';
import hi from './hi.json';

const compat = { en, kn, hi } satisfies Record<string, Record<keyof typeof en, string>>;

export function withCompatibility<En, Kn, Hi>(base: { en: En; kn: Kn; hi: Hi }) {
  return {
    en: { ...base.en, ...compat.en },
    kn: { ...base.kn, ...compat.kn },
    hi: { ...base.hi, ...compat.hi },
  };
}
