import { cookies, headers } from 'next/headers';
import { resolvePageLocale } from '../../lib/locale';
import { returnToPath } from '../../lib/return-to';
import { SignIn } from './signin';
import './signin.css';
import '../welcome/onboarding.css';
import '../legal/legal.css';

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[]; channel?: string; step?: string; returnTo?: string }>;
}) {
  // This route resolves locale locally so the existing middleware stays untouched.
  const [{ lang, channel, step, returnTo }, preferences, requestHeaders] = await Promise.all([
    searchParams,
    cookies(),
    headers(),
  ]);
  const locale = resolvePageLocale(
    typeof lang === 'string' ? lang : lang?.[0],
    preferences.get('bhava-lang')?.value,
    requestHeaders.get('accept-language') ?? '',
  );
  return <SignIn locale={locale} initialConsent={step === 'consent' && Boolean(preferences.get('__Host-bhava-consumer'))}
    returnTo={returnToPath(returnTo)} initialChannel={channel === 'email' ? 'email' : 'phone'} testMode={process.env.APP_ENV === 'test'} />;
}
