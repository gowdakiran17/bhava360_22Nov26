export interface Interpretation {
  text: string;
  evidence: readonly string[];
}
export * from './signals';

export * from './compose';

export { label, glossaryTerm, glossaryMeaning, message, reading } from './period-copy';
export * from './home-content';
export * from './phrase';
export { validPhrasing } from './phrasing-validation';
