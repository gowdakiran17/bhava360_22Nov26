import { catalogue } from '@bhava360/i18n';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { resolveBirth } from '../../../../../packages/core/src';
import { buildChart } from '../../../../api/src/consumer/chart';
import { useChartFeed } from '../live-feed';
import { livePlanets } from './display';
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
  const dto = await buildChart(dev, locale, new Set(), true, 'test', '2026-12-03');
  const planets = livePlanets(dto, locale);
  vi.mocked(useChartFeed).mockReturnValue({
    status: 'ready', data: planets, profiles: [dev], active: dev.id, retry: vi.fn(), select: vi.fn(),
  });
  const c = catalogue(locale);
  const html = renderToStaticMarkup(<Planets locale={locale} preserveLocale />);

  expect(html.match(/<article>/g)).toHaveLength(9);
  expect(html.match(/class="grade"/g)).toHaveLength(7);
  expect(html).toContain(c.chartPlanetTableTitle);
  expect(html).toContain(c.chartPlanetDegree);
  expect(html).toContain(c.chartPlanetPada);
  expect(html).toContain(c.chartAddBirthTime);
  expect(html).toContain(c.chartPlanetRetrograde);
  expect(html).not.toContain(c.comingSoon);
  expect(html).toContain('/chart/details?lang=' + locale);
  expect(html).toContain(`href="/chart?lang=${locale}"`);
  for (const planet of planets) {
    expect(html).toContain(planet.name);
    expect(html).toContain(planet.nakshatra);
    expect(html).toContain(planet.degree);
    expect(planet.degree).toMatch(/^\p{Decimal_Number}{1,2}° \p{Decimal_Number}{1,2}′$/u);
    if (planet.tone) {
      expect(html).toContain(planet.tone.label);
      expect(html).toContain(c[planet.tone.note]);
    }
  }
});
