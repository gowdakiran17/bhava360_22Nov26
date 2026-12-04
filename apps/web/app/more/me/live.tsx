'use client';

import type { Locale } from '@bhava360/i18n';
import { useAccount } from '../account';
import { Me } from './me';
import { formatProfile } from './profile';

export function LiveMe({ locale }: { locale: Locale }) {
  const account = useAccount(locale, true);
  const profiles = account.profiles.map((profile, index) =>
    formatProfile(profile, account.locale, index, profile.id === account.active ? account.city : undefined),
  );
  return (
    <Me
      locale={account.locale}
      profiles={profiles}
      active={account.active}
      status={account.status}
      retry={account.refresh}
      select={account.select}
      changeLocale={account.changeLocale}
      signOut={account.signOut}
    />
  );
}
