import { renderToStaticMarkup } from 'react-dom/server';
import { catalogue } from '@bhava360/i18n';
import { expect, it } from 'vitest';
import { CityView } from './view';

it.each(['en', 'kn', 'hi'] as const)('renders the synthetic city reading in %s', locale => {
  const c = catalogue(locale);
  const html = renderToStaticMarkup(<CityView locale={locale} datesHref="/planning/dates"
    input={<label>{c.planningCityLabel}<input defaultValue={c.planningCityExample} /></label>}
    result={{ city: c.planningCityExample, name: 'Asha', withholdBirthTime: false,
      sameSign: c.chartTaurus, steadyWork: true, reading: [c.planningCitySampleReading] }} />);
  expect(html.indexOf(c.planningCityLabel)).toBeLessThan(html.indexOf(c.planningCitySteady));
  expect(html).toContain(c.planningCitySampleReading);
  expect(html).toContain(c.planningCityMovingDate);
  if (locale === 'en') expect(html).toContain('Mumbai for Asha');
});

it('withholds rising sign content when the birth time is unavailable', () => {
  const html = renderToStaticMarkup(<CityView locale="en" datesHref="/planning/dates" input={null}
    result={{ city: 'Mumbai', name: 'Dev', withholdBirthTime: true, reading: [] }} />);
  expect(html).toContain('Add birth time');
  expect(html).not.toContain('rising sign');
});
