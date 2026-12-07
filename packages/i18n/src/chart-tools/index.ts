import en from './en.json';
import kn from './kn.json';
import hi from './hi.json';

// TODO-native-review: review the Kannada and Hindi Chart drafts.
const copies: Record<'en' | 'kn' | 'hi', typeof en> = { en, kn, hi };

export function chartToolsCatalogue(locale: keyof typeof copies) {
  return copies[locale];
}
