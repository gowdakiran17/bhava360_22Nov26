import en from './en.json';
import kn from './kn.json';
import hi from './hi.json';

export const planningDates = { en, kn, hi } satisfies Record<string, Record<keyof typeof en, string>>;
