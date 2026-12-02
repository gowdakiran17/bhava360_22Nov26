import { cookies, headers } from 'next/headers';
import { resolveLocale } from '../../../lib/locale';
import { Compatibility } from './compatibility';
import './compatibility.css';

export default async function CompatibilityPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[] }>;
}) {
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
  return <Compatibility locale={locale} />;
}
