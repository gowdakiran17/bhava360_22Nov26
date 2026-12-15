import { cookies, headers } from 'next/headers';
import { resolvePageLocale } from '../../../lib/locale';

export type PremiumQuery = Promise<{ lang?: string | string[] }>;

export async function premiumPreferences(searchParams: PremiumQuery) {
  const [{ lang }, preferences, requestHeaders] = await Promise.all([searchParams, cookies(), headers()]);
  const query = Array.isArray(lang) ? lang[0] : lang;
  const explicitLocale = query === 'en' || query === 'kn' || query === 'hi';
  return {
    locale: resolvePageLocale(query, preferences.get('bhava-lang')?.value, requestHeaders.get('accept-language') ?? ''),
    explicitLocale,
  };
}
