import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { catalogue } from '@bhava360/i18n';
import { Festivals } from './festivals';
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
