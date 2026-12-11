import { cookies, headers } from 'next/headers';
import { resolvePageLocale } from '../../../lib/locale';
import { Compatibility } from './compatibility';
import './compatibility.css';

export default async function CompatibilityPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[]; a?: string; b?: string; partner?: string; view?: string }>;
}) {
  const [{ lang, a, b, partner, view }, preferences, requestHeaders] = await Promise.all([
    searchParams,
    cookies(),
    headers(),
  ]);
  const locale = resolvePageLocale(
    typeof lang === 'string' ? lang : lang?.[0],
    preferences.get('bhava-lang')?.value,
    requestHeaders.get('accept-language') ?? '',
  );
  return <Compatibility locale={locale} partner={typeof partner === 'string' ? partner : undefined} initialScreen={view === 'result' || view === 'gana' || view === 'nadi' ? view : 'picker'} pair={typeof a === 'string' && typeof b === 'string' && a !== b ? [a, b] : undefined} />;
}
