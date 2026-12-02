import { cookies, headers } from 'next/headers';
import { resolveLocale } from '../../../lib/locale';
import { Panchang } from './panchang';

export default async function PanchangPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[] }>;
}) {
  const [{ lang }, cookieStore, requestHeaders] = await Promise.all([
    searchParams,
    cookies(),
    headers(),
  ]);
  const queryLocale = typeof lang === 'string' ? lang : undefined;
  const locale = resolveLocale(
    queryLocale,
    cookieStore.get('bhava-lang')?.value,
    requestHeaders.get('accept-language') ?? '',
  );
  return <Panchang locale={locale} keepLocale={!!queryLocale} />;
}
