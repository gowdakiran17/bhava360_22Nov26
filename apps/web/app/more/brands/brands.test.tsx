import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { Locale } from '@bhava360/i18n';
import { brandsCatalogue } from '../../../../../packages/i18n/src/brands';
import { SampleBrands } from './sample-view';
import { profile } from './sample';

function render(screen: Parameters<typeof SampleBrands>[0]['screen'], locale: Locale = 'en') {
  return renderToStaticMarkup(<SampleBrands screen={screen} locale={locale} />);
}

it('shows the hub categories and keeps the shipped More destination', () => {
  const html = render('hub');
  expect(html).toContain('68 brands');
  expect(html).toContain('15 brands');
  expect(html).toContain('href="/more/brands/cars"');
  expect(html).toContain('href="/more/brands/mobiles"');
  expect(html).toContain('href="/more" aria-current="page"');
  expect(html).not.toContain('Admin only');
  expect(html).not.toContain('SAMPLE');
  expect(html).not.toContain('<input');
  expect(profile.birthDate).toBe('1999-01-20');
});

it('keeps Maruti and Suzuki separate in the 68-manufacturer sample list', () => {
  const html = render('cars');
  expect(html.match(/class="car-row"/g)).toHaveLength(19);
  expect(html).toContain("All 68");
  expect(html).toContain('>Suzuki<');
  expect(html).toContain('>Maruti<');
  expect(html).toContain('href="/more/brands/toyota"');
  expect(html).toContain('href="/more/brands/maruti"');
  expect(html).toContain('Search a car brand');
  expect(html).toContain('Supportive for you');
  expect(html).toContain('Show all 32');
});

it('shows all 15 mobile brands and keeps the Planner action local', () => {
  const html = render('mobiles');
  expect(html.match(/class="brands-row"/g)).toHaveLength(15);
  expect(html).toContain('/planning/dates/results?activity=purchase');
  expect(html).not.toContain('/planning?');
});

it.each([['toyota', '5th', 'Uttara Phalguni'], ['maruti', '4th', 'Magha']] as const)(
  'shows %s activation, chart and Planner', (screen, house, star) => {
    const html = render(screen);
    expect(html).toContain('Your link to');
    expect(html).toContain('Your ' + house + ' house');
    expect(html).toContain(star);
    expect(html).toContain('data-activated="true"');
    expect(html).toContain('The car-buying check');
    expect(html).not.toContain('Where to take care');
    expect(html).toContain('href="/planning/dates/results?activity=vehicle-purchase"');
    expect(html).toContain('class="car-card car-rules"');
    expect(html).not.toContain('<details open');
  },
);

it('withholds chart-dependent sections from the unknown-time sample', () => {
  const html = render('unknown-time');
  expect(html).toContain('Add a birth time to see more');
  expect(html).toContain('Uttara Phalguni');
  expect(html).toContain('Needs your birth time');
  expect(html).not.toContain('class="car-pill"');
  expect(html).not.toContain('class="car-chart"');
  expect(html).not.toContain('How vehicles sit in your chart');
});

it.each(['kn', 'hi'] as const)('renders the draft %s catalogue and propagates locale', locale => {
  const html = render('hub', locale);
  expect(html).toContain('lang="' + locale + '"');
  expect(html).toContain('href="/more/brands/cars?lang=' + locale + '"');
  expect(html).not.toContain('Brands for you');
});

it.each(['en', 'kn', 'hi'] as const)('explains the birth star and profile switch in %s', locale => {
  const { text } = brandsCatalogue(locale);
  const html = render('mobiles', locale);
  expect(html).toContain(text('brandsBirthStarHelp'));
  expect(html).toContain(text('brandsSwitchHelp'));
});
