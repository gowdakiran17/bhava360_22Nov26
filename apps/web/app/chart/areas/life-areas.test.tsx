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
      expect(html).toContain(id === 'study' ? c.figInnerLife : c[`areas${name}`]);
    }
    expect(html).toContain('href="/chart?lang=en" aria-current="page"');
  });

  it.each(['en', 'kn', 'hi'] as const)('uses skeletons for every live area in %s', locale => {
    const c = catalogue(locale);
    for (const area of Object.keys(areas) as Array<keyof typeof areas>) {
      const html = renderToStaticMarkup(<LifeAreas locale={locale} area={area} />);
      expect(html).toContain(`lang="${locale}"`);
      expect(html).toContain(c[`areas${areas[area]}`]);
      expect(html).toContain('data-testid="Skeleton"');
      expect(html).not.toMatch(/\bsoon\b|ಶೀಘ್ರದಲ್ಲೇ|जल्द आ रहा है/iu);
      expect(html).not.toContain(c.areasSample);
    }
  });
});
