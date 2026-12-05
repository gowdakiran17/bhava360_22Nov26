import { cookies, headers } from 'next/headers';
import { resolveLocale } from '../../../lib/locale';
import { LivePanchang } from './live';

export default async function PanchangPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[]; date?: string | string[]; pin?: string | string[] }>;
}) {
  const [{ lang, date, pin }, cookieStore, requestHeaders] = await Promise.all([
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
  return <LivePanchang locale={locale} keepLocale={!!queryLocale}
    date={typeof date === 'string' ? date : undefined}
    pin={process.env.APP_ENV === 'test' && typeof pin === 'string' ? pin : undefined} />;
}
