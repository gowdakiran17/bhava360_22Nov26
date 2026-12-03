import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { premiumCatalogue, premiumCopy } from '../../../../../packages/i18n/src/premium';
import { Premium } from './premium';
import { sample } from './sample';

const render = (screen: Parameters<typeof Premium>[0]['screen']) =>
  renderToStaticMarkup(<Premium screen={screen} locale="en" />);

describe('Premium sample screens', () => {
  it('links only the featured preview from the hub and marks sample prices', () => {
    const html = render('hub');
    expect(html).toContain('href="/more/premium/preview"');
    expect(html).toContain('href="/more" aria-current="page"');
    for (const price of [sample.price, sample.otherPrice, sample.bundlePrice]) {
      expect(html).toContain(price);
    }
    expect(html).toContain('Sample price');
    expect(html).toContain('Gemini rising, from the Western zodiac.');
    expect(html).not.toContain('SAMPLE · PREMIUM REPORTS');
  });

  it('shows all seven preview contents entries and keeps the full reading separate', () => {
    const html = render('preview');
    expect(html).toContain('href="/more/premium"');
    expect(html).toContain('The full report continues');
    expect(html).toContain('About this report');
    expect(html.match(/data-free="/g)).toHaveLength(7);
    expect(html).toContain('Sample PDF page');
    expect(html).not.toContain('href="/more/premium/success"');
    expect(html).not.toContain('Your areas in 2027');
  });

  it('renders the frozen receipt and keeps its actions local', () => {
    const html = render('success');
    expect(html).toContain('Year Ahead 2027 is yours');
    expect(html).toContain('₹799 · Sample price');
    expect(html).toContain('Thu, 3 Dec 2026');
    expect(html).toContain('Read now');
    expect(html).not.toContain('href="/more/premium/year-2027"');
  });

  it('keeps area paragraphs and excludes the admin-only best months', () => {
    const html = render('year-2027');
    expect(html.match(/class="premium-month-row"/g)).toHaveLength(6);
    expect(html.match(/class="premium-card premium-area"/g)).toHaveLength(4);
    expect(html).toContain('Make the most of it');
    expect(html).toContain('Admin only');
    expect(html).not.toMatch(/best months/i);
  });

  it.each(['en', 'kn', 'hi'] as const)('has every Premium string in %s', locale => {
    const t = premiumCatalogue(locale);
    for (const key of Object.keys(premiumCopy) as (keyof typeof premiumCopy)[]) {
      expect(key).toMatch(/^premium/);
      expect(t(key).trim()).not.toBe('');
    }
  });
});
