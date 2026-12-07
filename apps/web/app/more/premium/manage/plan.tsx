'use client';

import { accountPremiumCopy, catalogue, type Locale } from '@bhava360/i18n';
import { Button, Card } from '@bhava360/ui';
import { useState } from 'react';
import { localizedDateTime } from '../../../../lib/time-range';
import { AccountScreen } from '../../account-screen';

export function ManagePlan({ locale, monthly = false }: { locale: Locale; monthly?: boolean }) {
  const t = accountPremiumCopy[locale];
  const c = catalogue(locale);
  const [cancelled, setCancelled] = useState(false);
  const date = localizedDateTime(locale, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' })(
    new Date(monthly ? '2027-01-07T12:00:00Z' : '2027-12-07T12:00:00Z'),
  );
  return <AccountScreen title={t['manage-plan.title']} locale={locale} back="/more/premium/success">
    <Card><dl className="account-kv">
      <dt>{c.sampleWeekWordPlan}</dt><dd>{monthly ? t['premium.monthly'] : t['manage-plan.1']}</dd>
      <dt>{t['manage-plan.2']}</dt><dd>{date}</dd>
      <dt>{t['manage-plan.3']}</dt><dd>{t['manage-plan.4']}</dd>
    </dl></Card>
    <Button variant="ghost" disabled={cancelled} onClick={() => setCancelled(true)}>{t['manage-plan.5']}</Button>
    <small>{monthly ? t['manage-plan.month-note'] : t['manage-plan.6']}</small>
    {cancelled && <p role="status">{t['manage-plan.cancelled']}</p>}
  </AccountScreen>;
}
