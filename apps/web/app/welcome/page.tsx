import { cookies, headers } from 'next/headers';
import { resolveLocale } from '../../lib/locale';
import { Welcome } from './welcome';
import './welcome.css';
import '../legal/legal.css';

export default async function WelcomePage({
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
  return <Welcome locale={locale} />;
}
