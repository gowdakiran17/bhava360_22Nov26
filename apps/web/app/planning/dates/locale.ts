import { cookies, headers } from 'next/headers';
import { resolveLocale } from '../../../lib/locale';

export type DateSearchParams = Promise<{ lang?: string | string[]; together?: string }>;

export async function dateLocale(searchParams: DateSearchParams) {
  const [query, preferences, requestHeaders] = await Promise.all([searchParams, cookies(), headers()]);
  const lang = Array.isArray(query.lang) ? query.lang[0] : query.lang;
  return {
    locale: resolveLocale(lang, preferences.get('bhava-lang')?.value, requestHeaders.get('accept-language') ?? ''),
    preserveLocale: Boolean(lang),
    together: query.together === "1",
  };
}
