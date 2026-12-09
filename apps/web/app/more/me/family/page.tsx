import { cookies, headers } from 'next/headers';
import { resolvePageLocale } from '../../../../lib/locale';
import { Family } from './family';
import './family.css';
import '../../../welcome/onboarding.css';

export default async function FamilyPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[] }>;
}) {
  const [{ lang }, preferences, requestHeaders] = await Promise.all([
    searchParams,
    cookies(),
    headers(),
  ]);
  const locale = resolvePageLocale(
    typeof lang === 'string' ? lang : lang?.[0],
    preferences.get('bhava-lang')?.value,
    requestHeaders.get('accept-language') ?? '',
  );
  return <Family locale={locale} />;
}
