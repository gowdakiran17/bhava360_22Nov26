import { renderToStaticMarkup } from 'react-dom/server';
import { catalogue } from '@bhava360/i18n';
import { describe, expect, it } from 'vitest';
import { Transits } from './transits';

describe('Transits', () => {
  it('renders the frozen sky, nine movers and the local reminder control', () => {
    const html = renderToStaticMarkup(<Transits locale="en" sample view="sky" preserveLocale />);
    expect(html).toContain('Thu 3 Dec 2026, 9:40 AM');
    expect(html.match(/class="transits-row"/g)).toHaveLength(9);
    expect(html).toContain('A quiet day: the Moon is 8th from your Moon');
    expect(html).toContain('href="/chart/transits/sade-sati?lang=en&amp;sample=1"');
    expect(html).toContain('href="/chart?lang=en" aria-current="page"');
    expect(html).toContain('role="switch" aria-checked="true"');
    expect(html).toContain('Both stay until 25 Jun 2028.');
  });

  it('marks the current phase and keeps the technical calculation out of the consumer markup', () => {
    const html = renderToStaticMarkup(<Transits locale="en" sample view="sade-sati" />);
    expect(html).toContain('You are in the last stretch');
    expect(html).toContain('30 Mar 2025 – 24 Feb 2028');
    expect(html).toContain('returns to Pisces on 21 Oct 2027');
    expect(html).toContain('Nothing needs to be bought. We do not sell Saturn products or pujas.');
    expect(html).toContain('href="/chart/transits/saturn-ahead?sample=1"');
    expect(html).not.toContain('Saturn in 12th, 1st, 2nd from natal Moon sign');
  });

  it('shows all four drawn steps and leaves family as a non-interactive preview', () => {
    const html = renderToStaticMarkup(<Transits locale="en" sample view="saturn-ahead" />);
    expect(html.match(/class="transits-number"/g)).toHaveLength(4);
    expect(html).toMatch(/<section class="transits-row transits-family">.*Coming soon<\/span><\/section>/);
    expect(html).toContain(catalogue('en').transitsOther);
  });

  it.each(['kn', 'hi'] as const)('renders the %s catalogue on every page', locale => {
    const c = catalogue(locale);
    expect(renderToStaticMarkup(<Transits locale={locale} sample view="sky" />)).toContain(c.transitsSkyHeading);
    expect(renderToStaticMarkup(<Transits locale={locale} sample view="sade-sati" />)).toContain(c.transitsStretch);
    expect(renderToStaticMarkup(<Transits locale={locale} sample view="saturn-ahead" />)).toContain(c.transitsAheadHeading);
  });
});
