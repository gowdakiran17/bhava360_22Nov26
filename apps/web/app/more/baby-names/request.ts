import { cookies, headers } from 'next/headers';
import { resolveLocale } from '../../../lib/locale';

export type NamesQuery = Promise<{
  lang?: string | string[];
  view?: string | string[];
}>;

export async function namesLocale(lang: string | string[] | undefined) {
  const [preferences, requestHeaders] = await Promise.all([
    cookies(),
    headers(),
  ]);
  return resolveLocale(
    typeof lang === 'string' ? lang : lang?.[0],
    preferences.get('bhava-lang')?.value,
    requestHeaders.get('accept-language') ?? '',
  );
}
