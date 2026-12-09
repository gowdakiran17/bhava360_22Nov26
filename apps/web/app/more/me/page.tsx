import { cookies, headers } from 'next/headers';
import { resolveLocale } from '../../../lib/locale';
import type { SettingsView } from './settings';
import { LiveAccountSettings } from './settings-live';
import { LiveMe } from './live';
import './me.css';

export default async function MePage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[]; view?: string }>;
}) {
  // This route resolves locale locally so the existing middleware stays untouched.
  const [{ lang, view }, preferences, requestHeaders] = await Promise.all([
    searchParams,
    cookies(),
    headers(),
  ]);
  const locale = resolveLocale(
    typeof lang === 'string' ? lang : lang?.[0],
    preferences.get('bhava-lang')?.value,
    requestHeaders.get('accept-language') ?? '',
  );
  if (!view || view === 'details') return <LiveMe locale={locale} />;
  const selected = view && ['privacy', 'notifications', 'edit', 'devices', 'export', 'delete', 'deleted'].includes(view)
    ? view as SettingsView : 'home';
  return <LiveAccountSettings locale={locale} view={selected} />;
}
