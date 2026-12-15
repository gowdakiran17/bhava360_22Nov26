import { cookies, headers } from 'next/headers';
import { resolvePageLocale } from '../../../lib/locale';

export type FestivalQuery = Promise<{ lang?: string | string[]; month?: string; date?: string }>;

export async function festivalPreferences(searchParams: FestivalQuery) {
  const [{ lang, month, date }, preferences, requestHeaders] = await Promise.all([
    searchParams,
    cookies(),
    headers(),
  ]);
  const query = typeof lang === 'string' ? lang : lang?.[0];
  return {
    month: typeof month === 'string' ? month : undefined,
    date: process.env.APP_ENV === 'test' && typeof date === 'string' ? date : undefined,
    locale: resolvePageLocale(
      query,
      preferences.get('bhava-lang')?.value,
      requestHeaders.get('accept-language') ?? '',
    ),
    explicitLocale: query === 'en' || query === 'kn' || query === 'hi',
  };
}
