import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { catalogue } from '@bhava360/i18n';
import { resolveBirth } from '../../../../../../packages/core/src/index';
import { createVedicEngine } from '../../../../../../packages/engine-vedic/src/index';
import { createSwissEphemeris } from '../../../../../../packages/ephemeris-swiss/src/index';
import type { PanchangDTO } from '../../../../../api/src/consumer/panchang';
import { PanchangPlusBlock } from './block';
import { PanchangPlus, ScheduleTabs } from './screen';
import { views } from './views';

it('links all four summaries and preserves the selected language', () => {
  const html = renderToStaticMarkup(<PanchangPlusBlock locale="kn" keepLocale />);
  for (const view of views) expect(html).toContain(`href="/planning/panchang/${view}?lang=kn"`);
});

it.each(views)('shows a loading state on the %s route without sample timings', view => {
  const html = renderToStaticMarkup(<PanchangPlus view={view} locale="en" />);
  expect(html).toContain(catalogue('en').planningLiveLoading);
  expect(html).not.toContain('6:28');
  expect(html).not.toMatch(/Coming soon|\bSoon\b|More coming|ಶೀಘ್ರದಲ್ಲೇ|जल्द आ रहा है/i);
});

it('renders the current computed slot and rhythm in Asha’s profile zone', async () => {
  const engine = createVedicEngine(await createSwissEphemeris());
  const timeZone = 'Asia/Kolkata';
  const instantUtc = resolveBirth('1999-01-20', '14:00', timeZone);
  const p = engine.computePanchang({ instantUtc, timeZone, latitude: 12.9716, longitude: 77.5946 });
  const data = { profileId: 'asha', timeZone, feed: { windows: p.windows } } as PanchangDTO;
  const start = p.windows!.choghadiya.day[0].startUtc;
  const html = renderToStaticMarkup(<ScheduleTabs data={data} locale="en" view="choghadiya" at={Date.parse(start)} />);
  expect(html.match(/<li/g)).toHaveLength(8);
  expect(html.match(/aria-current="time"/g)).toHaveLength(1);
  expect(html).toMatch(/Supportive|Steady|Take care/);
});
