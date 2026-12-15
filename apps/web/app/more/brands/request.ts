import { galleryEnabled } from '../../dev/gallery/access';
import { notFound } from 'next/navigation';
import { cookies, headers } from 'next/headers';
import { resolvePageLocale } from '../../../lib/locale';

export type BrandsQuery = Promise<{ lang?: string | string[]; date?: string | string[]; sample?: string | string[] }>;

export async function brandsPreferences(searchParams: BrandsQuery) {
  const [{ lang, date, sample }, preferences, requestHeaders] = await Promise.all([
    searchParams,
    cookies(),
    headers(),
  ]);
  const sampleLink = sample === '1';
  if (sampleLink && !galleryEnabled(process.env.APP_ENV)) notFound();
  const query = typeof lang === 'string' ? lang : lang?.[0];
  return {
    locale: resolvePageLocale(query, preferences.get('bhava-lang')?.value, requestHeaders.get('accept-language') ?? ''),
    date: process.env.APP_ENV === 'test' && typeof date === 'string' ? date : undefined,
    sampleLink,
    explicitLocale: query === 'en' || query === 'kn' || query === 'hi',
  };
}
