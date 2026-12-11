import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { accountPremiumCopy } from '@bhava360/i18n';
import { AccountRequests } from './me/account-requests';
import { ConsentSettings } from './me/consent-settings';
import { displayConsents } from './me/settings-live';
import { premiumPrices, Storefront } from './premium/storefront';
import { ManagePlan } from './premium/manage/plan';
import { Support } from '../support/support';
import { LegalPlaceholder } from '../legal/placeholder';

it('projects only the latest supported consent values', () => {
  expect(displayConsents([
    { purpose: 'analytics', granted: true },
    { purpose: 'updates', granted: true },
    { purpose: 'analytics', granted: false },
    { purpose: 'internal', granted: true },
  ])).toEqual({ analytics: false, updates: true });
});

it('formats sample plans in the requested locale', () => {
  expect(premiumPrices('en')).toEqual({ yearly: '₹1,499', monthly: '₹199', equivalent: '₹125' });
});

it.each(['en', 'kn', 'hi'] as const)('renders each account screen from the %s catalogue', locale => {
  const t = accountPremiumCopy[locale];
  expect(Object.keys(t)).toEqual(Object.keys(accountPremiumCopy.en));
  const cases = [
    [createElement(AccountRequests, { locale, view: 'devices' }), t['signed-in-devices.title']],
    [createElement(AccountRequests, { locale, view: 'export' }), t['export-my-data.4']],
    [createElement(AccountRequests, { locale, view: 'delete' }), t['delete-account.5']],
    [createElement(AccountRequests, { locale, view: 'deleted' }), t['account-deleted.1']],
    [createElement(ConsentSettings, { locale, view: 'privacy', offline: false }), t['privacy-data.5']],
    [createElement(ConsentSettings, { locale, view: 'notifications', offline: false }), t['notification-settings.8']],
    [createElement(Storefront, { locale, screen: 'hub' }), t['premium.6']],
    [createElement(Storefront, { locale, screen: 'preview' }), t['premium-preview.2']],
    [createElement(Storefront, { locale, screen: 'success' }), t['premium-success.2']],
    [createElement(ManagePlan, { locale }), t['manage-plan.title']],
    [createElement(Support, { locale }), t['support.1']],
    [createElement(LegalPlaceholder, { locale, name: 'refunds' }), t['refund-policy.title']],
    [createElement(LegalPlaceholder, { locale, name: 'disclaimer' }), t['disclaimer.title']],
  ] as const;
  for (const [element, label] of cases) {
    const html = renderToStaticMarkup(element);
    expect(html).toContain(label.replaceAll('&', '&amp;').replaceAll("'", '&#x27;'));
    expect(html).not.toMatch(/✦|\b(?:score|lucky|gems?)\b/i);
  }
});
