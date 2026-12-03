import { cookies, headers } from 'next/headers';
import { resolveLocale } from '../../../../lib/locale';
import { PanchangPlus } from './screen';
import type { View } from './sample';

export async function PanchangPlusRoute({ view, searchParams }: {
  view: View;
  searchParams: Promise<{ lang?: string | string[] }>;
}) {
  const [{ lang }, cookieStore, requestHeaders] = await Promise.all([
    searchParams, cookies(), headers(),
  ]);
  const query = typeof lang === 'string' ? lang : undefined;
  const locale = resolveLocale(query, cookieStore.get('bhava-lang')?.value,
    requestHeaders.get('accept-language') ?? '');
  return <PanchangPlus view={view} locale={locale} keepLocale={!!query} />;
}
