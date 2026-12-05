import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { catalogue } from '@bhava360/i18n';
import { Reports } from './reports';
import { sampleHub, sampleYear } from './sample';

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams('lang=en'),
}));

const c = catalogue('en');

it('renders the All hub in order and links only the featured report', () => {
  const html = renderToStaticMarkup(<Reports locale="en" sample hub={sampleHub(c)} />);
  expect(html).toContain('href="/dev/gallery/reports/year-2027?lang=en"');
  expect(html).toContain('aria-pressed="true">All');
  expect(html).toContain('href="/more?lang=en" aria-current="page"');
  for (const title of [
    c.reportsCareer,
    c.reportsRelationships,
    c.reportsMoney,
    c.reportsHealth,
    c.reportsOther,
    c.reportsSaved,
  ]) {
    expect(html).toContain(title);
  }
  expect(html).not.toMatch(/<input|design review|20 Jan 1999/i);
});

it('renders the frozen Year Ahead with locked technical details and no best months', () => {
  const html = renderToStaticMarkup(<Reports locale="en" sample year={sampleYear(c)} />);
  expect(html).toContain('href="/dev/gallery/reports?lang=en"');
  for (const copy of [
    c.reportsMarsDates,
    c.reportsRahuDates,
    c.reportsHealthCopy,
    c.reportsAdmin,
  ]) {
    expect(html).toContain(copy);
  }
  expect(html).not.toMatch(/best months|<input|20 Jan 1999/i);
});

it.each(['kn', 'hi'] as const)(
  'renders the hub and Year Ahead in %s',
  (locale) => {
    const local = catalogue(locale);
    expect(renderToStaticMarkup(<Reports locale={locale} sample hub={sampleHub(local)} />)).toContain(
      local.reportsIntro,
    );
    expect(renderToStaticMarkup(<Reports locale={locale} sample year={sampleYear(local)} />)).toContain(
      local.reportsShort1,
    );
  },
);
