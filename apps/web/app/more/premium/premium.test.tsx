import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { catalogue, decisionsPremiumCatalogue } from '@bhava360/i18n';
import { premiumCatalogue } from '../../../../../packages/i18n/src/premium';
import { premiumDisplay, premiumEndpoint } from './feed';
import { Premium } from './premium';

it.each(['en', 'kn', 'hi'] as const)('renders the localized no-payment confirmation in %s', locale => {
  const html = renderToStaticMarkup(<Premium screen="success" locale={locale} />);
  expect(html).toContain(decisionsPremiumCatalogue(locale).dpNoPayment);
  expect(html).not.toContain(catalogue(locale).comingSoon);
  expect(html).not.toContain('✦');
  expect(html).not.toContain('Asha');
});

it.each(['en', 'kn', 'hi'] as const)('requests real feeds in %s', locale => {
  expect(premiumEndpoint('hub', locale)).toBe('reports?lang=' + locale);
  expect(premiumEndpoint('preview', locale)).toBe('year-ahead?year=2027&lang=' + locale);
  expect(premiumEndpoint('year-2027', locale)).toBe(premiumEndpoint('preview', locale));
  expect(premiumDisplay(null, locale)).toBeNull();
  const hub = renderToStaticMarkup(<Premium screen="hub" locale={locale} />);
  expect(hub.replace(/<[^>]+>/g, '')).toContain(premiumCatalogue(locale)('premiumYourReports'));
  expect(hub).not.toContain('Asha');
  expect(hub).not.toContain('₹');
});
