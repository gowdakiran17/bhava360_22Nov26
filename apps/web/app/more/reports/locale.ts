import { cookies, headers } from 'next/headers';
import { resolvePageLocale } from '../../../lib/locale';

export type ReportSearchParams = Promise<{ lang?: string | string[]; date?: string | string[] }>;

export async function reportLocale(searchParams: ReportSearchParams) {
  const [{ lang }, preferences, requestHeaders] = await Promise.all([
    searchParams,
    cookies(),
    headers(),
  ]);

  return resolvePageLocale(
    typeof lang === 'string' ? lang : lang?.[0],
    preferences.get('bhava-lang')?.value,
    requestHeaders.get('accept-language') ?? '',
  );
}
