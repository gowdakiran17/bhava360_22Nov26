import { cookies, headers } from 'next/headers';
import { resolvePageLocale } from '../../lib/locale';
import { Welcome } from './welcome';
import './onboarding.css';
import '../legal/legal.css';

export default async function WelcomePage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[]; step?: string }>;
}) {
  const [{ lang, step }, preferences, requestHeaders] = await Promise.all([
    searchParams,
    cookies(),
    headers(),
  ]);
  const locale = resolvePageLocale(
    typeof lang === 'string' ? lang : lang?.[0],
    preferences.get('bhava-lang')?.value,
    requestHeaders.get('accept-language') ?? '',
  );
  return <Welcome locale={locale} step={step} signedIn={Boolean(preferences.get('__Host-bhava-consumer'))} />;
}
