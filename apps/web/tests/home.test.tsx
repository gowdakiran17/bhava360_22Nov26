import { renderToStaticMarkup as render } from 'react-dom/server';
import { expect, it } from 'vitest';
import { catalogue } from '@bhava360/i18n';
import { Home } from '../app/home/sample-home';
import { TodayDetail, AreaRows } from '../app/home/period';
import { periods, profiles, titles } from '../app/home/sample';

const props = {
  locale: 'en',
  askHref: '/ask',
  planningHref: '/planning',
} as const;
const c = catalogue('en');
it.each(periods)(
  'renders the %s sections in order and only the approved reading',
  (period) => {
    const html = render(<Home {...props} initialPeriod={period} />);
    const titlesInOrder = [
      c[titles[period]],
      c.homeGoodTimes,
      c.homeLife,
      ...(period === 'Today' ? [c.homeAhead] : []),
      c.homeAsk,
      c.homePanchang,
    ];
    expect(
      [...html.matchAll(/class="home-heading".*?<h2>(.*?)<\/h2>/gs)].map((m) =>
        m[1].replace('&#x27;', "'"),
      ),
    ).toEqual(titlesInOrder);
    expect(html.includes(c.homeAhead)).toBe(period === 'Today');
    expect(html).not.toMatch(/design review|made-up person|\bsample\b/i);
    expect(html.match(/✦/g)).toHaveLength(2); // One reading marker and the Ask label.
    expect(html).toContain(c[`sample${period}Headline`]);
    expect(render(<AreaRows locale="en" period={period} />)).not.toMatch(
      /Mercury|Venus|Mars|Jupiter|Saturn|\bSun\b|\bMoon\b/i,
    );
  },
);
it('keeps the six section headings for missing and loading data', () => {
  for (const state of ['empty', 'loading'] as const) {
    const html = render(
      <Home
        {...props}
        states={{
          period: state,
          times: state,
          life: state,
          ahead: state,
          ask: state,
          panchang: state,
        }}
      />,
    );
    expect(html.match(/class="home-heading"/g)).toHaveLength(6);
    expect(
      html.match(
        state === 'empty' ? /class="empty-state"/g : /data-testid="Skeleton"/g,
      ),
    ).toHaveLength(6);
    expect(html).not.toContain(c.sampleTodayReading);
  }
});
it('uses only the synthetic profiles and localizes the detail worksheet', () => {
  expect(profiles.map((p) => p.name)).toEqual([
    'Asha',
    'Ravi',
    'Meera',
    'Kabir',
    'Dev',
  ]);
  for (const locale of ['en', 'kn', 'hi'] as const) {
    const copy = catalogue(locale),
      html = render(<TodayDetail locale={locale} />);
    for (const text of [
      copy.homeDayFlow,
      copy.sampleSheetMorning,
      copy.sampleSheetWork,
      copy.homeWhatMayHelp,
      copy.sampleSheetWhy,
    ])
      expect(html).toContain(text);
  }
});

import { HomeView } from '../app/home/home';
it('keeps the live section order while loading, signed out or unavailable', () => {
  for (const state of ['empty', 'error', 'loading'] as const)
    for (const period of periods) {
      const html = render(
        <HomeView
          {...props}
          period={period}
          setPeriod={() => {}}
          select={() => {}}
          retry={() => {}}
          view={{ profiles: [], active: null, data: null, state }}
        />,
      );
      expect(html.match(/class="home-heading"/g)).toHaveLength(
        period === 'Today' ? 6 : 5,
      );
      expect(html.includes(c.homeAhead)).toBe(period === 'Today');
      expect(html).not.toMatch(/Asha|9:40 AM|3 Dec 2026/);
      expect(html).not.toContain(c.sampleTodayReading);
      if (state === 'error') expect(html).toContain(c.homeLiveError);
    }
});
