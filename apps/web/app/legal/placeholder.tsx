'use client';

import { accountPremiumCopy, type Locale } from '@bhava360/i18n';
import { AccountNotice, AccountScreen } from '../more/account-screen';

export function LegalPlaceholder({ name, locale }: { name: 'refunds' | 'disclaimer'; locale: Locale }) {
  const copy = accountPremiumCopy[locale];
  return name === 'refunds'
    ? <AccountScreen title={copy['refund-policy.title']} locale={locale} nav={false}>
      <AccountNotice title={copy['refund-policy.1']}>{copy['refund-policy.2']}</AccountNotice>
      <p>{copy['refund-policy.3']}</p>
    </AccountScreen>
    : <AccountScreen title={copy['disclaimer.title']} locale={locale} nav={false}>
      <p>{copy['disclaimer.1']}</p>
      <AccountNotice title={copy['disclaimer.2']}>{copy['disclaimer.3']}</AccountNotice>
    </AccountScreen>;
}
