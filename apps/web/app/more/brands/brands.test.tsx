import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { Locale } from '@bhava360/i18n';
import { brandsCatalogue } from '../../../../../packages/i18n/src/brands';
import { SampleBrands } from './sample-view';
import { bestDay, profile } from './sample';

function render(screen: Parameters<typeof SampleBrands>[0]['screen'], locale: Locale = 'en') {
  return renderToStaticMarkup(<SampleBrands screen={screen} locale={locale} />);
}

it('shows the hub categories and keeps the shipped More destination', () => {
  const html = render('hub');
  expect(html).toContain('18 brands');
  expect(html).toContain('15 brands');
  expect(html).toContain('href="/more/brands/cars"');
  expect(html).toContain('href="/more/brands/mobiles"');
  expect(html).toContain('href="/more" aria-current="page"');
  expect(html).not.toContain('Admin only');
  expect(html).not.toContain('SAMPLE');
  expect(html).not.toContain('<input');
  expect(profile.birthDate).toBe('1999-01-20');
});

it('keeps Maruti and Suzuki separate in the 19-row local list', () => {
  const html = render('cars');
  expect(html.match(/class="brands-row"/g)).toHaveLength(19);
  expect(html).toContain('>Suzuki<');
  expect(html).toContain('>Maruti<');
  expect(html).toContain('href="/more/brands/toyota"');
  expect(html).toContain('href="/more/brands/hyundai"');
  expect(html).toContain('Search a car brand or model');
});

it('shows all 15 mobile brands and keeps the Planner action local', () => {
  const html = render('mobiles');
  expect(html.match(/class="brands-row"/g)).toHaveLength(15);
  expect(html).toContain('Mon 14 Dec can be a good day · Open Planner');
  expect(html).not.toContain('/planning?');
});

it.each(['toyota', 'hyundai'] as const)('renders every approved buying window and model for %s', screen => {
  const html = render(screen);
  for (const time of [...bestDay.windows, bestDay.avoid, ...bestDay.alternatives.map(([, times]) => times)]) {
    expect(html).toContain(time);
  }
  expect(html.match(/class="brands-panel brands-model"/g)).toHaveLength(screen === 'toyota' ? 6 : 4);
  const { text } = brandsCatalogue('en');
  for (const key of ['brandsPearl', 'brandsSilver', 'brandsBlue'] as const) {
    expect(html).toContain(text(key));
  }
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
