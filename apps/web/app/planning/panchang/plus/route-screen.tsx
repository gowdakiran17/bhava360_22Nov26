import { cookies, headers } from 'next/headers';
import { resolvePageLocale } from '../../../../lib/locale';
import { PanchangPlus } from './screen';
import type { View } from './views';

export async function PanchangPlusRoute({ view, searchParams }: {
  view: View;
  searchParams: Promise<{ lang?: string | string[]; explorer?: string | string[] }>;
}) {
  const [{ lang, explorer }, cookieStore, requestHeaders] = await Promise.all([
    searchParams, cookies(), headers(),
  ]);
  const query = typeof lang === 'string' ? lang : undefined;
  const locale = resolvePageLocale(query, cookieStore.get('bhava-lang')?.value,
    requestHeaders.get('accept-language') ?? '');
  return <PanchangPlus view={view} locale={locale} keepLocale={!!query} explorer={view === 'hora' && explorer === '1'} />;
}
