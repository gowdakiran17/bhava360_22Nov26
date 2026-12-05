import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const cacheKey = Symbol.for('@bhava360/core/kb-json');
const processGlobals = globalThis as typeof globalThis & {
  [cacheKey]?: Map<string, unknown>;
};
const cache = processGlobals[cacheKey] ??= new Map();
const sourceRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../../kb/dist-json');
let root: string | undefined;

function bundleRoot() {
  // A bundled server may run from its app directory in a different checkout.
  return root ??= [sourceRoot, resolve('kb/dist-json'), resolve('../../kb/dist-json')]
    .find(candidate => existsSync(candidate)) ?? sourceRoot;
}

function freezeJson(value: unknown) {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freezeJson(child);
    Object.freeze(value);
  }
}

/** Read a shared generated KB bundle using its path relative to kb/dist-json. */
export function kbJson<T = any>(path: string): T {
  const directory = bundleRoot();
  const file = resolve(directory, path + '.json');
  if (!file.startsWith(directory + sep)) throw new RangeError('Invalid KB bundle path');
  if (!cache.has(file)) {
    const value: unknown = JSON.parse(readFileSync(file, 'utf8'));
    if (process.env.NODE_ENV === 'test' || process.env.APP_ENV === 'test') freezeJson(value);
    cache.set(file, value);
  }
  return cache.get(file) as T;
}
