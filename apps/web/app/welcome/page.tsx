import { cookies, headers } from 'next/headers';
import { resolvePageLocale } from '../../lib/locale';
import { returnToPath } from '../../lib/return-to';
import { Welcome } from './welcome';
import './onboarding.css';
import '../legal/legal.css';

export default async function WelcomePage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[]; step?: string; returnTo?: string }>;
}) {
  const [{ lang, step, returnTo }, preferences, requestHeaders] = await Promise.all([
    searchParams,
    cookies(),
    headers(),
  ]);
  const locale = resolvePageLocale(
    typeof lang === 'string' ? lang : lang?.[0],
    preferences.get('bhava-lang')?.value,
    requestHeaders.get('accept-language') ?? '',
  );
  return <Welcome locale={locale} step={step} returnTo={returnToPath(returnTo)} signedIn={Boolean(preferences.get('__Host-bhava-consumer'))} />;
}
