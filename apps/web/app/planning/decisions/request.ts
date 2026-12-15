import { cookies, headers } from 'next/headers';
import { resolvePageLocale } from '../../../lib/locale';

export type DecisionQuery = { lang?: string | string[] };

export async function decisionLocale(searchParams: Promise<DecisionQuery>) {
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
