import { cookies, headers } from 'next/headers';
import { resolvePageLocale } from '../../../lib/locale';
import { ChartDetails } from './details';

export default async function Page({ searchParams }: {
  searchParams: Promise<{ lang?: string | string[]; date?: string; view?: string }>;
}) {
  const [query, preferences, requestHeaders] = await Promise.all([searchParams, cookies(), headers()]);
  const lang = Array.isArray(query.lang) ? query.lang[0] : query.lang;
  const locale = resolvePageLocale(lang, preferences.get('bhava-lang')?.value, requestHeaders.get('accept-language') ?? '');
  const date = process.env.APP_ENV === 'test' && typeof query.date === 'string' ? query.date : undefined;
  return <ChartDetails locale={locale} preserveLocale={Boolean(lang)} date={date} legacy={query.view === 'interpretation'} />;
}
