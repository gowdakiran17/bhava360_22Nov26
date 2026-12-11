import { cookies, headers } from 'next/headers';
import { resolveLocale } from '../../../../lib/locale';
import { FamilyFlow } from './family-flow';
import { Family } from './family';
import './family.css';
import '../../../welcome/onboarding.css';

export default async function FamilyPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[]; add?: string; manage?: string }>;
}) {
  // This route resolves locale locally so the existing middleware stays untouched.
  const [{ lang, add, manage }, preferences, requestHeaders] = await Promise.all([
    searchParams,
    cookies(),
    headers(),
  ]);
  const locale = resolveLocale(
    typeof lang === 'string' ? lang : lang?.[0],
    preferences.get('bhava-lang')?.value,
    requestHeaders.get('accept-language') ?? '',
  );
  return manage === '1' || add === '1' ? <Family locale={locale} add={add === '1'} /> : <FamilyFlow locale={locale} />;
}
