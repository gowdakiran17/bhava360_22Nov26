import { catalogue } from '@bhava360/i18n';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { resolveBirth } from '../../../../../packages/core/src';
import { buildChartDetails } from '../../../../api/src/consumer/chart-details';
import { useChartFeed } from '../live-feed';
import { liveChartDetails } from '../details/display';
import { Planets } from './planets';

vi.mock('../live-feed', async importOriginal => ({
  ...await importOriginal<typeof import('../live-feed')>(),
  useChartFeed: vi.fn(),
}));

it.each(['en', 'kn', 'hi'] as const)('renders Dev’s planet data with localized labels in %s', async locale => {
  const timeZone = 'Asia/Kolkata';
  const dev = {
    id: 'dev', name: 'Dev', city: 'Chennai', latitude: 13.0827, longitude: 80.2707, timeZone,
    birthInstantUtc: resolveBirth('1995-01-05', '12:00', timeZone), timePrecision: 'unknown' as const,
  };
  const dto = await buildChartDetails(dev, locale, new Set(), true, 'test', '2026-12-03');
  const display = liveChartDetails(dto, locale)!;
  vi.mocked(useChartFeed).mockReturnValue({
    status: 'ready', data: display, profiles: [dev], active: dev.id, retry: vi.fn(), select: vi.fn(),
  });
  const c = catalogue(locale);
  const html = renderToStaticMarkup(<Planets locale={locale} preserveLocale />);

  expect(html.match(/class="planets-open"/g)).toHaveLength(9);
  expect(html.match(/class="grade"/g) ?? []).toHaveLength(display.planets.filter(planet => planet.tone).length);
  expect(html).toContain(c.moreLanePlanets);
  expect(html).not.toContain(c.chartPlanetDegree);
  expect(html).toContain(c.chartAddBirthTime);
  expect(html).toContain(c.chartPlanetRetrograde);
  expect(html).not.toContain(c.comingSoon);
  expect(html).toContain('/chart/details?lang=' + locale);
  expect(html).toContain(`href="/chart?lang=${locale}"`);
  vi.mocked(useChartFeed).mockReturnValue({
    status: 'ready', data: { ...display, planets: display.planets.map(planet => ({ ...planet, signLine: null, houseLine: null })) },
    profiles: [dev], active: dev.id, retry: vi.fn(), select: vi.fn(),
  });
  expect(renderToStaticMarkup(<Planets locale={locale} />)).toContain(c.comingSoon);
  for (const planet of display.planets) {
    expect(html).toContain(planet.name);
    expect(html).toContain(planet.star);
    expect(planet.house).toBeNull();
  }
});
