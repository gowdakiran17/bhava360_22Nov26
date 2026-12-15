'use client';

import type { Locale } from '@bhava360/i18n';
import { useAccount } from './account';
import { ToolsHub } from './tools-hub';

export function LiveMore({ locale }: { locale: Locale }) {
  const account = useAccount(locale);
  return <ToolsHub locale={account.locale} status={account.status} retry={account.refresh}
    pendingLocale={account.pendingLocale} changeLocale={account.changeLocale}
    name={account.profiles.find(profile => profile.id === account.active)?.display_name}
    count={account.status === 'ready' || account.status === 'empty' ? account.profiles.length : undefined} />;
}
