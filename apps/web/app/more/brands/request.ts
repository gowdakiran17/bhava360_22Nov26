import { cookies, headers } from 'next/headers';
import { resolveLocale } from '../../../lib/locale';

export type BrandsQuery = Promise<{ lang?: string | string[] }>;

export async function brandsPreferences(searchParams: BrandsQuery) {
  const [{ lang }, preferences, requestHeaders] = await Promise.all([
    searchParams,
    cookies(),
    headers(),
  ]);
  const query = typeof lang === 'string' ? lang : lang?.[0];
  return {
    locale: resolveLocale(query, preferences.get('bhava-lang')?.value, requestHeaders.get('accept-language') ?? ''),
    explicitLocale: query === 'en' || query === 'kn' || query === 'hi',
  };
}
