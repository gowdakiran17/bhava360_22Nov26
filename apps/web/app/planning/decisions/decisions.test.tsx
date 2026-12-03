import { renderToStaticMarkup } from 'react-dom/server';
import { catalogue } from '@bhava360/i18n';
import { expect, it, vi } from 'vitest';
import { Decisions } from './decisions';

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams('lang=en'),
}));

const base = '/planning/decisions';
const c = catalogue('en');

it('links to the three frozen checks and marks Planning current', () => {
  const html = renderToStaticMarkup(<Decisions locale="en" screen="hub" />);
  for (const path of ['/house', '/vehicle', '/mobile', '/house/result']) {
    expect(html).toContain(`href="${base}${path}?lang=en"`);
  }
  expect(html).toContain('href="/planning?lang=en" aria-current="page"');
  expect(html).toContain(c.decisionsOpens);
  expect(html.split('href="/planning/dates?lang=en"')).toHaveLength(3);
  expect(html).not.toMatch(/href="[^"]*good-dates|design review|<form/);
});

it('renders the fixed house input without collecting address or birth data', () => {
  const html = renderToStaticMarkup(<Decisions locale="en" screen="house" />);
  expect(html).toContain('aria-pressed="true"><strong>N</strong>');
  expect(html).toContain(c.decisionsPrivacy);
  expect(html).toContain(`href="${base}/house/result?lang=en"`);
  expect(html).not.toMatch(/<input|<form/);
});

it('shows the house comparison and locked method', () => {
  const html = renderToStaticMarkup(<Decisions locale="en" screen="result" />);
  expect(html).toContain(c.decisionsMostly);
  expect(html).toContain(`href="/planning/dates?lang=en">${c.decisionsFind}</a>`);
  expect(html).toContain(c.decisionsPurchase);
  expect(html).toContain(c.decisionsAdmin);
  expect(html.match(/data-tone="Different"/g)).toHaveLength(2);
});

it.each([
  ['vehicle', 'KA 05 MN 4521', 3],
  ['mobile', '98450 31226', 4],
] as const)('shows the frozen %s sample and highlights its group digit', (screen, number, reduced) => {
  const html = renderToStaticMarkup(<Decisions locale="en" screen={screen} />);
  expect(html).toContain(number);
  expect(html).toContain(`class="decisions-highlight">${reduced}</b>`);
  expect(html).toContain(c.decisionsAdmin);
  expect(html).not.toMatch(/<input|<form/);
});

it.each(['kn', 'hi'] as const)('renders localized copy in %s', (locale) => {
  expect(renderToStaticMarkup(<Decisions locale={locale} screen="hub" />)).toContain(
    catalogue(locale).decisionsIntro,
  );
});
