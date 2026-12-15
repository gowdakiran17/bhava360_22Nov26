import { cookies, headers } from 'next/headers';
import { resolvePageLocale } from '../../../lib/locale';

export type AreaSearchParams = Promise<{ lang?: string | string[] }>;

export async function areaLocale(searchParams: AreaSearchParams) {
  const [query, preferences, requestHeaders] = await Promise.all([searchParams, cookies(), headers()]);
  const lang = Array.isArray(query.lang) ? query.lang[0] : query.lang;
  return {
    locale: resolvePageLocale(lang, preferences.get('bhava-lang')?.value, requestHeaders.get('accept-language') ?? ''),
    preserveLocale: Boolean(lang),
  };
}
