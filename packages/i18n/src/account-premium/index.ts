import en from './en.json';
import kn from './kn.json';
import hi from './hi.json';

export const accountPremiumCopy = { en, kn, hi } satisfies Record<'en' | 'kn' | 'hi', Record<keyof typeof en, string>>;
// TODO-native-review: Kannada and Hindi Premium confirmation and return copy.
export const accountPremiumNativeReview = { kn: 'pending', hi: 'pending' } as const;
