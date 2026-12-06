'use client';

import type { Locale } from '@bhava360/i18n';
import { useAccount } from './account';
import { MoreHub } from './more';

export function LiveMore({ locale }: { locale: Locale }) {
  const account = useAccount(locale);
  const name = account.profiles.find(({ id }) => id === account.active)?.display_name;
  return (
    <MoreHub locale={account.locale} name={name} status={account.status}
      pendingLocale={account.pendingLocale} retry={account.refresh} changeLocale={account.changeLocale} />
  );
}
