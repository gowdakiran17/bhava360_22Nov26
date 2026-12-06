import type { DatabaseSync } from 'node:sqlite';
export function normalize(value: string): string;
export function reverse(value: string): string;
export const legacyCities: Partial<Record<number, string>>;
export function buildFixture(db: DatabaseSync, rows: (string | number)[][]): void;
