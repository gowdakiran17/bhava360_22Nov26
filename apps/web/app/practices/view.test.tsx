import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { catalogue } from '@bhava360/i18n';
import { PracticesView, practiceRows } from './view';

describe('practice display', () => {
  it('renders the sample practices in the specified order', () => {
    const html = renderToStaticMarkup(<PracticesView locale="en" rows={practiceRows('en', 'sample')} />);
    const copy = catalogue('en');
    const strings = [copy.practiceTitle, copy.panMon, copy.practiceMonday, copy.practiceOptional, copy.practiceWater,
      copy.practiceChant, copy.practiceMeal, copy.practicePause, copy.practiceElder, copy.practiceFooter];
    let position = -1;
    for (const text of strings) {
      const next = html.indexOf(text, position + 1);
      expect(next, text).toBeGreaterThan(position);
      position = next;
    }
  });

  it('projects approved practice rows without using samples to fill missing data', () => {
    const rows = practiceRows('en', [{ title: 'Water a plant' }, null, { title: 'Help an elder' }]);
    expect(rows.map(row => row.title)).toEqual(['Water a plant', undefined, undefined, undefined, 'Help an elder']);
    expect(renderToStaticMarkup(<PracticesView locale="en" rows={rows} />)).not.toContain(catalogue('en').comingSoon);
  });

  it.each(['kn', 'hi'] as const)('renders the translated sample in %s', locale => {
    const copy = catalogue(locale);
    const html = renderToStaticMarkup(<PracticesView locale={locale} rows={practiceRows(locale, 'sample')} />);
    expect(html).toContain(copy.practiceTitle);
    expect(html).toContain(copy.practiceChant);
    expect(html).not.toContain(catalogue('en').practiceTitle);
  });
});
