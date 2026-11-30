export interface Interpretation {
  text: string;
  evidence: readonly string[];
}
export * from './signals';

export * from './compose';

export { label } from './period-copy';
