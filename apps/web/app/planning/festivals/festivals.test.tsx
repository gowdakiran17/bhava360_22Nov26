import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { catalogue } from '@bhava360/i18n';
import { Festivals, festivalList } from './festivals';
import * as fixtures from './sample';
const { sample } = fixtures;

it('renders the frozen month, all fourteen events, and the Planning links', () => {
  const html = renderToStaticMarkup(<Festivals sample={fixtures} screen="month" locale="en" />);
  expect(html.match(/class="festivals-row"/g)).toHaveLength(14);
  expect(html).toContain('aria-current="date">3');
  expect(html).toContain('Christmas');
  expect(html).toContain('Public holiday');
  expect(html).toContain('Datta Jayanti');
  expect(html).toContain('href="/planning/festivals/reminders"');
  expect(html).toContain('href="/planning" aria-current="page"');
  expect(html).not.toContain('SAMPLE');
  expect(html).not.toContain('<input');
  expect(sample.profile).toEqual({
    name: 'Asha',
    birthDate: '1999-01-20',
    birthTime: '14:00',
    city: 'Bengaluru',
    rising: 'Taurus',
    moon: 'Aquarius',
    nakshatra: 'Shatabhisha',
  });
});

it.each(['en', 'kn', 'hi'] as const)(
  'renders six local switches and the frozen calendar defaults in %s',
  (locale) => {
    const c = catalogue(locale);
    const html = renderToStaticMarkup(
      <Festivals sample={fixtures} screen="reminders" locale={locale} explicitLocale />,
    );
    expect(html.match(/role="switch"/g)).toHaveLength(6);
    expect(html.match(/aria-checked="true"/g)).toHaveLength(4);
    expect(html).toContain('href="/planning/festivals?lang=' + locale + '"');
    expect(html).toContain('aria-pressed="true">' + c.festivalsAmanta);
    expect(html).toContain('aria-pressed="true">' + c.festivalsDayBefore);
    expect(html).toContain(c.festivalsBengaluru);
  },
);

it('prefers named observances over generic rows only on the same civil date', () => {
  const event = (id: Parameters<typeof festivalList>[0][number]['id'], date: string) =>
    ({ id, date, startUtc: date + 'T06:30:00Z' });
  expect(festivalList([
    event('ekadashi', '2026-12-04'),
    event('utpanna', '2026-12-04'),
    event('dhanu', '2026-12-16'),
    event('sankranti', '2026-12-16'),
    event('ekadashi', '2027-01-03'),
  ]).map(row => row.id)).toEqual(['utpanna', 'dhanu', 'ekadashi']);
});
