import { cookies, headers } from 'next/headers';
import { resolveLocale } from '../../../lib/locale';
import { Me } from './me';
import './me.css';

export default async function MePage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[] }>;
}) {
  // This route resolves locale locally so the existing middleware stays untouched.
  const [{ lang }, preferences, requestHeaders] = await Promise.all([
    searchParams,
    cookies(),
    headers(),
  ]);
  const locale = resolveLocale(
    typeof lang === 'string' ? lang : lang?.[0],
    preferences.get('bhava-lang')?.value,
    requestHeaders.get('accept-language') ?? '',
  );
  return <Me locale={locale} />;
}
