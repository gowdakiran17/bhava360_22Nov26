import { cookies, headers } from 'next/headers';
import { resolveLocale } from '../../lib/locale';
import { LegalPageContent } from './page-content';
import type { LegalPageName } from './links';
import './legal.css';

export type LegalRouteProps = {
  searchParams: Promise<{ lang?: string | string[]; from?: string }>;
};

export async function LegalRoute({ name, searchParams }: LegalRouteProps & { name: LegalPageName }) {
  const [{ lang, from }, preferences, requestHeaders] = await Promise.all([
    searchParams,
    cookies(),
    headers(),
  ]);
  const locale = resolveLocale(
    typeof lang === 'string' ? lang : lang?.[0],
    preferences.get('bhava-lang')?.value,
    requestHeaders.get('accept-language') ?? '',
  );

  return <LegalPageContent name={name} locale={locale} from={from} />;
}
