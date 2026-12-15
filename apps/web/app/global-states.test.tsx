import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { catalogue, type Locale } from '@bhava360/i18n';
import { expect, it } from 'vitest';
import { ComingSoonState, CouldNotLoad, LoadState, SavedToast } from './global-states';

it.each<Locale>(['en', 'kn', 'hi'])('renders ordered skeletons and localized states in %s', locale => {
  const c = catalogue(locale);
  const home = renderToStaticMarkup(createElement(LoadState, { locale, kind: 'home' }));
  const chart = renderToStaticMarkup(createElement(LoadState, { locale, kind: 'chart' }));
  expect(home.match(/class="state-loading-block"/g)).toHaveLength(3);
  expect(chart.indexOf(c.chartSouth)).toBeLessThan(chart.indexOf(c.chartNorth));
  expect(chart.indexOf(c.chartNorth)).toBeLessThan(chart.indexOf(c.statePlacing));
  expect(renderToStaticMarkup(createElement(ComingSoonState, { locale }))).toContain(c.statePeriodTitle);
  expect(renderToStaticMarkup(createElement(CouldNotLoad, { locale, retry: () => {} }))).toContain(c.homeLiveRetry);
  expect(renderToStaticMarkup(createElement(SavedToast, { locale, visible: true }))).toContain(c.stateSaved);
});
