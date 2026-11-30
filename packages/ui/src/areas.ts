export const areas = [
  'career',
  'love-marriage',
  'money',
  'health',
  'family-home',
  'learning',
] as const;
export type Area = (typeof areas)[number];
