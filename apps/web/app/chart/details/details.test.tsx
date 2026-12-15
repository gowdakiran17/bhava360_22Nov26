import { renderToStaticMarkup } from 'react-dom/server';
import { catalogue, chartDetailsCatalogue, type Locale } from '@bhava360/i18n';
import { expect, it, vi } from 'vitest';
import { detailsProfiles } from '../../../../../e2e/chart-details-fixtures.mjs';
import { buildChartDetails } from '../../../../api/src/consumer/chart-details';
import { ChartDetails } from './details';
import { liveChartDetails, type ChartDetailsDisplay } from './display';

const live = vi.hoisted(() => ({
  data: null as ChartDetailsDisplay | null, status: 'ready', active: 'dev',
  profiles: [{ id: 'dev', name: 'Dev' }], retry: vi.fn(), select: vi.fn(),
}));
vi.mock('../live-feed', async importOriginal => ({
  ...await importOriginal<typeof import('../live-feed')>(),
  useChartFeed: () => live,
}));

it.each(['en', 'kn', 'hi'] as const)('renders localized interpretation and unknown-time states in %s', async (locale: Locale) => {
  const c = catalogue(locale);
  const copy = chartDetailsCatalogue(locale);
  const [asha, , dev] = detailsProfiles;
  const dto = await buildChartDetails(dev, locale, new Set(), true, 'production', null);
  live.data = liveChartDetails(dto, locale);
  const html = renderToStaticMarkup(<ChartDetails locale={locale} preserveLocale />);
  expect(html).toContain(copy.interpretationTitle);
  expect(html).toContain(copy.details);
  expect(html).toContain(c.chartSun);
  expect(html).toContain(live.data!.planets[0].signLabel);
  expect(html.split(c.chartReadingUnavailable)).toHaveLength(10);
  expect(html.split(c.chartAddBirthTime)).toHaveLength(10);
  expect(html).toContain('/chart?lang=' + locale);
  expect(html).not.toMatch(/✦|vedic\./);

  const known = await buildChartDetails(asha, locale, new Set(), true, 'test', null);
  live.data = liveChartDetails(known, locale);
  expect(live.data!.houses).toHaveLength(12);
  expect(live.data!.houses[0].name).toBe(c.chartHouseN.replace('{n}', c.chartOrdinal1));
  for (const line of [known.feed!.planets[0].signLine, known.feed!.planets[0].houseLine]) {
    expect(line).toBeTruthy();
    expect(renderToStaticMarkup(<ChartDetails locale={locale} />)).toContain(line);
  }
}, 20000);
