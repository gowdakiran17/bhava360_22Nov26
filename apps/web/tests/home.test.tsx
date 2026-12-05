import { renderToStaticMarkup as render } from 'react-dom/server';
import * as React from 'react';
import { expect, it, vi } from 'vitest';
import { catalogue } from '@bhava360/i18n';
import { Home } from '../app/home/sample-home';
import { TodayDetail, AreaRows } from '../app/home/period';
import { periods, profiles, titles } from '../app/home/sample';

vi.mock('react', { spy: true });
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock('../lib/use-daily-view', { spy: true });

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

import * as dailyView from '../lib/use-daily-view';
import { Home as LiveHome, HomeView } from '../app/home/home';
import type { HomeDTO } from '../../api/src/consumer/home';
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
      expect(html).toContain('<form action="/ask">');
      if (state === 'error') {
        const failed = period === 'Today' ? ['period', 'times', 'life', 'ahead', 'panchang']
          : ['period', 'times', 'life', 'panchang'];
        for (const section of failed) {
          const body = html.match(new RegExp('class="home-section ' + section + '".*?</section>', 's'))?.[0];
          expect(body).toContain(c.homeLiveError);
          expect(body).toContain(c.homeLiveRetry);
        }
        expect(html.match(/class="read-more"/g)).toHaveLength(failed.length);
      }
    }
});

it.each(['Asha', 'Ravi'])(
  'renders the ready Home DTO for %s across all periods',
  (name) => {
    const complete = name === 'Asha',
      city = complete ? 'Bengaluru' : 'Mysuru';
    const instant = '2027-01-08T06:16:00Z',
      afternoon = '2027-01-08T07:02:00Z';
    for (const period of periods) {
      const data: HomeDTO = {
        profileId: name,
        name,
        city,
        period:
          period === 'Today' ? 'today' : period === 'Week' ? 'week' : 'month',
        timeZone: 'Asia/Kolkata',
        instantUtc: instant,
        localDate: '2027-01-08',
        start: period === 'Week' ? '2027-01-04' : '2027-01-01',
        end: period === 'Week' ? '2027-01-10' : '2027-01-31',
        feed: {
          headline: name + ' may plan ahead.',
          detail: [],
          reading: name + ' can make time for reflection.',
          aiLine: null,
          why: 'Mercury may bring work into focus.',
          areas: [
            {
              area: 'career',
              aiLine: null,
              why: 'Saturn may bring work into focus.',
              text: 'Planning may help. You can review a shared task.',
              tone: 'Supportive',
            },
            {
              area: 'money',
              aiLine: null,
              why: null,
              text: complete ? 'You may review expenses.' : null,
              tone: 'Steady',
            },
            {
              area: 'love-marriage',
              aiLine: null,
              why: null,
              text: 'A conversation may help.',
              tone: complete ? 'Take care' : null,
            },
          ],
          times: {
            traditional: null,
            good: [{ startUtc: instant, endUtc: afternoon }],
            best: {
              startUtc: instant,
              endUtc: afternoon,
              kind: 'abhijit',
              text: undefined,
            },
            avoid: [],
            noWindow: null,
          },
          panchang: {
            context: null,
            rise: instant,
            set: afternoon,
            tithi: { name: 'Pratipada', until: afternoon },
            nextTithi: { name: 'Dvitiya', until: '2027-01-10T08:00:00Z' },
            nakshatra: { name: 'Ashwini', from: instant },
            yoga: { name: 'Shiva', from: instant },
          },
          life: null,
          addBirthTime: undefined,
          strip: [],
          highlights: [],
          bestDays: [],
          bestDaysLine: undefined,
          goGentlyDay: null,
          ahead: [{ date: '2027-01-09', text: '', tone: 'Supportive' }],
          month: {
            days: [{ date: '2027-01-09', tone: 'Supportive' }, { date: '2027-01-19', tone: 'Steady' }],
            events: [{ date: '2027-01-20', event: 'full' }],
          },
        },
      };
      const view = {
        data,
        state: 'ready' as const,
        active: name,
        profiles: [{ id: name, name }],
      };
      const html = render(
        <HomeView
          {...props}
          period={period}
          view={view}
          setPeriod={() => {}}
          select={() => {}}
          retry={() => {}}
        />,
      );
      expect(
        [...html.matchAll(/class="home-heading".*?<h2>(.*?)<\/h2>/gs)].map(
          (m) => m[1].replace('&#x27;', "'"),
        ),
      ).toEqual([
        c[titles[period]],
        c.homeGoodTimes,
        c.homeLife,
        ...(period === 'Today' ? [c.homeAhead] : []),
        c.homeAsk,
        c.homePanchang,
      ]);
      expect(html).not.toContain(c.comingSoon);
      if (period === 'Month') {
        expect(html).toContain(c.homeLaneFirst);
        expect(html).toContain(c.homeLaneSecond);
        expect(html).toContain(c.plannerFullMoon);
      }
      expect(html).toContain(data.feed!.headline);
      expect(html).toContain(data.feed!.reading);
      expect(
        html.split('class="home-section period"')[1].split('</section>')[0],
      ).not.toContain('data-testid="AIBadge"');
      expect(
        html
          .split('class="area-row work"')[1]
          ?.split('class="area-row money"')[0],
      ).toContain('Planning may help. You can review a shared task.');
      expect(html).toContain('Saturn may bring work into focus.');
      expect(html.split('class="why"')[1]).toContain(
        'Mercury may bring work into focus.',
      );
      expect(html).toContain(city);
      expect(html).toContain('11:46 AM');
      expect(html).toContain('12:32 PM');
      expect(html).not.toMatch(/\d:\d\d\s*[ap]m\b/);
      if (period === 'Week') expect(html).toContain('Mon 4 Jan – Sun 10 Jan');
      expect(html.match(/data-testid="ToneTag"/g)).toHaveLength(
        (complete ? 3 : 2) + (period === 'Today' ? 1 : 0),
      );
      if (!complete) {
        const money = html
          .split('class="area-row money"')[1]
          .split('class="area-row love"')[0];
        expect(money).toContain('class="empty-state"');
        expect(money).toContain('data-testid="ToneTag"');
        const love = html
          .split('class="area-row love"')[1]
          .split('</section>')[0];
        expect(love).toContain('A conversation may help.');
        expect(love).not.toContain('data-testid="ToneTag"');
      }
      for (const sample of [
        c.sampleHeroDate,
        c[`sample${period}Headline`],
        c[`sample${period}Reading`],
        c.sampleLifeTitle,
      ]) {
        expect(html).not.toContain(sample);
      }
    }
  },
);


it.each(['Week', 'Month'] as const)('keeps Home %s loading while a cold read retries', async period => {
  vi.useFakeTimers();
  let cleanup = () => {};
  const effect = vi.mocked(React.useEffect).mockImplementation(run => { cleanup = run() || (() => {}); });
  const state = vi.mocked(React.useState)
    .mockReturnValueOnce([period, vi.fn()]).mockReturnValueOnce([0, vi.fn()]);
  const refs = vi.mocked(React.useRef)
    .mockReturnValueOnce({ current: 0 }).mockReturnValueOnce({ current: false });
  type View = React.ComponentProps<typeof HomeView>['view'];
  let view: View = { state: 'loading', data: null, profiles: [], active: null };
  const snapshot = vi.mocked(dailyView.useDailyView<View>).mockReturnValue([
    view, (update: React.SetStateAction<View>) => { view = typeof update === 'function' ? update(view) : update; },
  ]);
  const endpoint = '/consumer/home?period=' + period.toLowerCase();
  let readingAttempts = 0;
  const data = { profileId: 'asha', period: period.toLowerCase(), feed: {} };
  const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async path => {
    if (path === '/consumer/session') return Response.json({ active_profile_id: 'asha' });
    if (path === '/consumer/profiles') return Response.json([{ id: 'asha', display_name: 'Asha' }]);
    expect(path).toBe(endpoint);
    if (++readingAttempts === 1) return new Response(null, { status: 503 });
    return Response.json(data);
  });
  try {
    LiveHome(props);
    await vi.advanceTimersByTimeAsync(1_999);
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(view).toMatchObject({ state: 'loading', active: 'asha', data: null });
    await vi.advanceTimersByTimeAsync(1);
    expect(fetch).toHaveBeenCalledTimes(4);
    expect(view).toMatchObject({ state: 'ready', data });
  } finally {
    cleanup();
    for (const mock of [effect, state, refs, snapshot]) mock.mockReset();
    fetch.mockRestore();
    vi.useRealTimers();
  }
});
