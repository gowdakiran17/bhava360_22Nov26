import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { catalogue } from '@bhava360/i18n';
import { PanchangPlusBlock } from './block';
import { PanchangPlus } from './screen';
import { views } from './sample';

const c = catalogue('en');

it('links all four summaries, preserving the selected language', () => {
  const html = renderToStaticMarkup(<PanchangPlusBlock locale="kn" keepLocale />);
  for (const view of views) expect(html).toContain(`href="/planning/panchang/${view}?lang=kn"`);
  expect(html).toContain(catalogue('kn').plusEclipse);
});

it('shows the frozen day and approved night rows with choghadiya rhythms', () => {
  const html = renderToStaticMarkup(<PanchangPlus view="choghadiya" locale="en" />);
  expect(html.match(/<li/g)).toHaveLength(12);
  expect(html).toMatch(/aria-current="time"><b>9:18 – 10:44 AM<\/b>/);
  expect(html).toContain(c.plusDifferent);
});

it('shows only uses for the twelve day horas and first six night horas', () => {
  const html = renderToStaticMarkup(<PanchangPlus view="hora" locale="en" />);
  expect(html.match(/<li/g)).toHaveLength(18);
  expect(html).toMatch(/aria-current="time"><b>9:18 – 10:15 AM<\/b>/);
  expect(html).toContain(c.plusHoursDetail);
  expect(html).not.toContain('plus-badge');
});

it('keeps travel planning local and shows the optional custom and safety note', () => {
  const request = vi.spyOn(globalThis, 'fetch');
  try {
    const html = renderToStaticMarkup(<PanchangPlus view="travel" locale="en" />);
    for (const label of [c.plusDisha, c.plusOptional, c.plusNextWindow, c.plusRoad, c.comingSoon]) {
      expect(html).toContain(label);
    }
    expect(html).not.toContain('href="/planning/dates');
    expect(request).not.toHaveBeenCalled();
  } finally {
    request.mockRestore();
  }
});

it('includes both December 18 entries and the next Guru Pushya', () => {
  const html = renderToStaticMarkup(<PanchangPlus view="yogas" locale="en" />);
  expect(html.match(/class="plus-date"/g)).toHaveLength(11);
  expect(html.match(/<b>18<\/b>/g)).toHaveLength(2);
  expect(html).toContain(c.plusAmritSiddhi);
  expect(html).toContain(c.plusGuruMeaning);
});

it.each([
  ['choghadiya', /How choghadiya is worked out|Sunrise to sunset ÷ 8|split into eight parts/i],
  ['hora', /weekday's lord at sunrise/i],
  ['travel', /Moon is in Virgo, which marks the south/i],
  ['yogas', /How special yogas are found|Weekday × nakshatra tables|Uttara Phalguni and Hasta|one special star for each weekday|Pushya on a Thursday/i],
] as const)('omits technical reasoning and the admin tag from the consumer %s view', (view, method) => {
  const html = renderToStaticMarkup(<PanchangPlus view={view} locale="en" />);
  expect(html).not.toMatch(method);
  expect(html).not.toMatch(/admin only/i);
});
