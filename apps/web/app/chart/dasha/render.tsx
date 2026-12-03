import { cookies, headers } from 'next/headers';
import { resolveLocale } from '../../../lib/locale';
import { Dasha } from './dasha';

export type DashaSearchParams = Promise<{ lang?: string | string[] }>;

export async function renderDasha(view: 'timeline' | 'period' | 'events', searchParams: DashaSearchParams) {
  const [query, preferences, requestHeaders] = await Promise.all([searchParams, cookies(), headers()]);
  const lang = Array.isArray(query.lang) ? query.lang[0] : query.lang;
  const locale = resolveLocale(lang, preferences.get('bhava-lang')?.value, requestHeaders.get('accept-language') ?? '');
  return <Dasha view={view} locale={locale} preserveLocale={Boolean(lang)} />;
}
