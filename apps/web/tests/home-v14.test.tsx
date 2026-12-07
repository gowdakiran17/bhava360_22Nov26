import { renderToStaticMarkup as render } from 'react-dom/server';
import { expect, it } from 'vitest';
import { catalogue } from '@bhava360/i18n';
import { message } from '@bhava360/interpretation';
import { DayView } from '../app/home/day-view';
import { HomePicker } from '../app/home/picker';
import { sampleAreaDay } from '../app/home/sample';

it.each(['en', 'kn', 'hi'] as const)('renders the gallery scenarios in %s', locale => {
  const copy = (key: string) => message('modules/home/copy.yaml#messages/' + key, locale);
  for (const [area, unknown] of [
    ['work', false], ['business', false], ['family', false], ['tough', false], ['work', true], [undefined, false],
  ] as const) {
    const html = render(<DayView locale={locale} model={sampleAreaDay(locale, area, unknown, copy)} />);
    expect(html).not.toMatch(/\{\w+\}/);
    expect(html).toContain(catalogue(locale).homeV14Remedies);
  }
});

it('keeps every section in order and marks unavailable sections', () => {
  const html = render(<DayView locale="en" model={{}} retry={() => {}} />);
  const sections = [...html.matchAll(/<section id="home-([^"]+)"[\s\S]*?<\/section>/g)];
  expect(sections.map(section => section[1])).toEqual([
    'answer', 'actions', 'times', 'practices', 'ask', 'week', 'season', 'ahead', 'sky', 'explore',
  ]);
  for (const [markup, id] of sections) {
    if (id !== 'explore') expect(markup).toContain(catalogue('en').comingSoon);
  }
  expect(html).not.toContain('✦');
});

it('uses the profile choices to select the picker cards and focus chips', () => {
  const html = render(<HomePicker locale="en" initial={{ areas: ['work', 'family'], topics: ['Boss', 'Interview'] }} onSave={() => {}} />);
  expect(html.match(/aria-pressed="true"/g)).toHaveLength(4);
  expect(html).toContain('Show my day · 2 picked');
  expect(html).toContain(catalogue('en').homeV14PickSkip);
});
