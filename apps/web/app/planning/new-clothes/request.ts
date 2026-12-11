import { cookies, headers } from 'next/headers';
import { resolvePageLocale } from '../../../lib/locale';

export async function clothesLocale(lang: string | string[] | undefined) {
  const [preferences, requestHeaders] = await Promise.all([cookies(), headers()]);
  const query = typeof lang === 'string' ? lang : undefined;
  return {
    locale: resolvePageLocale(
      query,
      preferences.get('bhava-lang')?.value,
      requestHeaders.get('accept-language') ?? '',
    ),
    keepLocale: query === 'en' || query === 'kn' || query === 'hi',
  };
}
