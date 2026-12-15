import { notFound } from 'next/navigation';
import { cookies, headers } from 'next/headers';
import { resolvePageLocale } from '../../../lib/locale';
import { galleryEnabled } from '../../dev/gallery/access';

export type TransitsSearchParams = Promise<{ lang?: string | string[]; date?: string; sample?: string }>;

export async function transitLocale(searchParams: TransitsSearchParams) {
  const [query, preferences, requestHeaders] = await Promise.all([searchParams, cookies(), headers()]);
  const sample = query.sample === '1';
  if (sample && !galleryEnabled(process.env.APP_ENV)) notFound();
  const lang = Array.isArray(query.lang) ? query.lang[0] : query.lang;
  return {
    locale: resolvePageLocale(lang, preferences.get('bhava-lang')?.value, requestHeaders.get('accept-language') ?? ''),
    preserveLocale: Boolean(lang),
    date: process.env.APP_ENV === 'test' && typeof query.date === 'string' ? query.date : undefined,
    sample,
  };
}
