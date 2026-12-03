import { catalogue } from '@bhava360/i18n';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LifeAreas } from './life-areas';
import { areas } from './sample';

describe('Life areas', () => {
  it('links all six themes and marks Your Chart active', () => {
    const c = catalogue('en');
    const html = renderToStaticMarkup(<LifeAreas locale="en" preserveLocale />);
    for (const [id, name] of Object.entries(areas)) {
      expect(html).toContain(`href="/chart/areas/${id}?lang=en"`);
      expect(html).toContain(c[`areas${name}Theme`]);
    }
    expect(html).toContain('href="/chart?lang=en" aria-current="page"');
  });

  it.each([
    ['work', ['02', '14', '16', '23'], '4:04 – 5:01 PM · Jupiter hora'],
    ['money', ['14', '24', '25'], '6:39 – 7:36 AM · Venus hora'],
  ] as const)('renders the frozen %s reading and keeps technical rules locked', (area, days, hora) => {
    const c = catalogue('en');
    const html = renderToStaticMarkup(<LifeAreas locale="en" area={area} />);
    expect([...html.matchAll(/datetime="2026-12-(\d{2})"/gi)].map(match => match[1])).toEqual(days);
    expect(html).toContain(hora);
    expect(html.match(/href="\/ask"/g)).toHaveLength(4);
    expect(html.match(/✦/g)).toHaveLength(1);
    expect(html).toContain(c.areasOptional);
    expect(html).toContain(c.areasAdmin);
    expect(html).not.toMatch(/transits to 10th|2nd lord; Saturn|Best months/);
    expect(html.includes(c.areasMoneyNote)).toBe(area === 'money');
  });

  it.each(['love', 'health', 'family', 'study'] as const)('keeps all template slots for %s', area => {
    const c = catalogue('en');
    const html = renderToStaticMarkup(<LifeAreas locale="en" area={area} />);
    for (const label of [c.areasAi, c.areasShapes, c.areasTimeline, c.areasDates, c.areasTry, c.areasAsk, c.areasRules]) {
      expect(html).toContain(label);
    }
    expect(html).toContain(c.areasSoon);
    expect(html).not.toContain('✦');
    expect(html.includes('Family uses Ravi')).toBe(area === 'family');
  });

  it.each(['kn', 'hi'] as const)('renders the %s draft catalogue', locale => {
    const c = catalogue(locale);
    const html = renderToStaticMarkup(<LifeAreas locale={locale} area="work" />);
    expect(html).toContain(`lang="${locale}"`);
    expect(html).toContain(c.areasWorkAi);
    expect(html).toContain(c.areasFooter);
  });
});
