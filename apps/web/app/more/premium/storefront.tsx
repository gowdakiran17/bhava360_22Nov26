'use client';

import { accountPremiumCopy, catalogue, decisionsPremiumCatalogue, type Locale } from '@bhava360/i18n';
import { Button, Card, EmptyState, Sheet } from '@bhava360/ui';
import { useState, type ReactNode } from 'react';
import { localizedDateTime } from '../../../lib/time-range';
import { AccountActions, AccountLinkButton, AccountNotice, AccountScreen } from '../account-screen';

export function premiumPrices(locale: Locale) {
  const format = new Intl.NumberFormat(locale, { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  return { yearly: format.format(1499), monthly: format.format(199), equivalent: format.format(125) };
}

export function Storefront({ screen, locale, monthly = false, reading, live, account }: {
  screen: 'hub' | 'preview' | 'success'; locale: Locale; monthly?: boolean;
  reading?: ReactNode; live?: boolean; account?: ReactNode;
}) {
  const t = accountPremiumCopy[locale];
  const c = catalogue(locale);
  const copy = decisionsPremiumCatalogue(locale);
  const [plan, setPlan] = useState<'yearly' | 'monthly'>(monthly ? 'monthly' : 'yearly');
  const [confirm, setConfirm] = useState(false);
  const [sampleConfirmed, setSampleConfirmed] = useState(false);
  const price = premiumPrices(locale);
  const href = (path: string) => path + (path.includes('?') ? '&' : '?') + 'lang=' + locale;
  const root = '/more/premium';
  const planQuery = plan === 'monthly' ? '?plan=monthly' : '';
  const date = localizedDateTime(locale, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' })(
    new Date(plan === 'monthly' ? '2027-01-07T12:00:00Z' : '2027-12-07T12:00:00Z'),
  );
  const title = screen === 'preview' ? t['premium-preview.title'] : copy.dpPremium;
  const [lead, emphasis, tail] = t['premium.3'].split('*');

  return <AccountScreen title={title} locale={locale} back={screen === 'hub' && !sampleConfirmed ? '/more' : root}>
    {!sampleConfirmed && account}
    {screen === 'hub' && !sampleConfirmed && <>
      <section className="account-hero">
        <small>{t['premium.1']} · {t['premium.2']}</small>
        <h2>{lead}{emphasis && <em>{emphasis}</em>}{tail}</h2>
        <p>{t['premium.4']}</p>
      </section>
      <Card><div className="account-options">
        <label><span>{t['premium.yearly'].replace('{price}', price.yearly)}<small>{t['premium.equivalent'].replace('{price}', price.equivalent)}</small></span>
          <input type="radio" name="premium-plan" checked={plan === 'yearly'} onChange={() => setPlan('yearly')} /></label>
        <label><span>{t['premium.monthly-price'].replace('{price}', price.monthly)}<small>{t['premium.5']}</small></span>
          <input type="radio" name="premium-plan" checked={plan === 'monthly'} onChange={() => setPlan('monthly')} /></label>
      </div></Card>
      <Card><h2>{t['premium.6']}</h2><ul>
        {[t['premium.7'], t['premium.year-report'], t['premium.8'], t['premium.9']].map(label => <li key={label}>{label}</li>)}
      </ul></Card>
      <a href={href(root + '/preview')}>{t['premium.10']}</a>
      <AccountActions><Button onClick={() => setConfirm(true)}>
        {t[plan === 'yearly' ? 'premium.continue-year' : 'premium.continue-month'].replace('{price}', price[plan])}
      </Button><small>{t['premium.11']}</small></AccountActions>
      <Sheet open={confirm} closeLabel={c.closeSheet} title={t['premium-confirm.4']} onClose={() => setConfirm(false)}>
        <dl className="account-kv">
          <dt>{c.sampleWeekWordPlan}</dt><dd>{t[plan === 'yearly' ? 'premium-confirm.1' : 'premium.monthly']}</dd>
          <dt>{t['premium-confirm.2']}</dt><dd>{t['premium.confirm-price'].replace('{price}', price[plan])}</dd>
          <dt>{t['premium-confirm.3']}</dt><dd>{date}</dd>
        </dl>
        <AccountNotice title={t['premium-confirm.4']}>{t['premium-confirm.5']}</AccountNotice>
        <Button onClick={() => {
          setConfirm(false);
          setSampleConfirmed(true);
        }}>{t['premium-confirm.6']}</Button>
      </Sheet>
    </>}
    {screen === 'preview' && <>
      {(!live || reading) && <Card><h2>{t['premium-preview.sample']}</h2>
        {live ? reading : <><h2>{t['premium-preview.1']}</h2><p>{t['premium-preview.example']}</p></>}
      </Card>}
      <Card><h2>{t['premium-preview.2']}</h2><strong>{t['premium-preview.3']}</strong><p>{t['premium-preview.4']}</p></Card>
      <AccountLinkButton href={href(root)}>{t['premium-preview.5']}</AccountLinkButton>
    </>}
    {(screen === 'success' || sampleConfirmed) && <>
      <EmptyState heading="h2" title={t[sampleConfirmed ? 'premium-success.sample' : 'premium-success.2']}>
        {sampleConfirmed && <p>{t['premium-confirm.5']}</p>}
      </EmptyState>
      <AccountLinkButton href={href(root)}>{t['premium-success.back']}</AccountLinkButton>
      {sampleConfirmed && <a href={href(root + '/manage' + planQuery)}>{t['premium-success.5']}</a>}
    </>}
  </AccountScreen>;
}
