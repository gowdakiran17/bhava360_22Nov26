import { cookies, headers } from 'next/headers';
import { resolveLocale } from '../../../lib/locale';

export type TransitsSearchParams = Promise<{ lang?: string | string[] }>;

export async function transitLocale(searchParams: TransitsSearchParams) {
  const [query, preferences, requestHeaders] = await Promise.all([searchParams, cookies(), headers()]);
  const lang = Array.isArray(query.lang) ? query.lang[0] : query.lang;
  return {
    locale: resolveLocale(lang, preferences.get('bhava-lang')?.value, requestHeaders.get('accept-language') ?? ''),
    preserveLocale: Boolean(lang),
  };
}
