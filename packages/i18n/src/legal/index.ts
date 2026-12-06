import en from './en.json';
import kn from './kn.json';
import hi from './hi.json';

export const legalCopy = { en, kn, hi } satisfies Record<
  string,
  Record<keyof typeof en, string>
>;

export const legalNativeReview = { kn: 'draft', hi: 'draft' } as const;

export const legalNotice = { version: 'consent-v1', updated: '2026-12-06' } as const;
