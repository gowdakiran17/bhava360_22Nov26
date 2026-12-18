import { expect, it } from 'vitest';
import { buildPanchang } from '../../api/src/consumer/panchang';
import { buildHome } from '../../api/src/consumer/home';

const fixture = {
  id: 'asha',
  name: 'Asha',
  city: 'Bengaluru',
  latitude: 12.9716,
  longitude: 77.5946,
  timeZone: 'Asia/Kolkata',
  birthInstantUtc: '1999-01-20T08:30:00Z',
  timePrecision: 'known',
} as const;

it('keeps Wednesday Durmuhurta, clips Amrit kalam and starts the yoga at sunrise for Asha', async () => {
  const now = new Date('2026-12-09T13:20:00Z');
  const [panchang, home] = await Promise.all([
    buildPanchang(fixture, 'en', new Set(), true, 'test', null, now, undefined, false),
    buildHome(fixture, 'today', 'en', new Set(), true, 'test', null, now, undefined,
      { areas: ['work'], topics: ['Interview'], area: 'work' }),
  ]);
  const feed = panchang.feed!;
  expect(feed.windows?.abhijit).toBeNull();
  const beforeSunrise = await buildPanchang(fixture, 'en', new Set(), true, 'test', null,
    new Date('2026-12-08T19:00:00Z'), undefined, false);
  expect(beforeSunrise.feed?.vara).toBe('Tuesday');
  expect(beforeSunrise.feed?.windows?.abhijit).toBeNull();
  expect(home.feed?.times.traditional?.abhijit).toBeNull();
  expect(feed.windows?.durmuhurta).toHaveLength(1);
  expect(feed.windows?.amritKalam[0]?.endUtc).toBe(feed.windows?.durmuhurta[0]?.startUtc);
  expect(feed.sunriseYoga.name).toBe('Dhriti');
  expect(feed.nextYoga?.name).toBe('Shula');
  const { liveDisplay } = await import('../app/planning/panchang/display');
  const almanac = liveDisplay(panchang, 'en');
  expect(almanac?.copy.panAlso).toContain('Abhijit, the midday period, is traditionally not used on Wednesdays.');
  expect(almanac?.good.map(row => row.label)).not.toContain('Abhijit');
  expect(almanac?.quiet.map(row => row.label)).toContain('Durmuhurta');
  expect(Date.parse(feed.nextYoga!.endUtc)).toBeGreaterThan(Date.parse(feed.nextSunriseUtc!));
  const { liveDayView } = await import('../app/home/day-live');
  const display = liveDayView(home, panchang, 'en', 'work');
  expect(display.hora?.line).toMatch(/Mercury.*earlier today.*next 7:59.*9:02/);
  expect(display.times?.full.find(row => row.id === 'new-start-pause')).toMatchObject({
    time: '11:49 AM-1:37 PM', title: 'Pause for new starts (Durmuhurta, Rahu kalam)',
  });
  expect(display.upcoming).toEqual(expect.arrayContaining([
    expect.objectContaining({ title: 'A good window for a new start: Fri 25 Dec, 5:33-6:00 PM.' }),
    expect.objectContaining({
      title: 'Purnima fast and Datta Jayanti: Wed 23 Dec (the full-moon tithi is in the evening).',
      detail: 'The full moon tithi ends 6:58 AM on Thu 24 Dec.',
    }),
    expect.objectContaining({ date: '2026-12-26', title: expect.stringMatching(/Sankashti Chaturthi/), detail: 'Sat 26 Dec · moonrise 8:37 PM' }),
  ]));
  expect(display.upcoming?.filter(row => ['2026-12-16', '2026-12-20'].includes(row.date))).toHaveLength(2);
  expect(display.periods?.find(row => row.label === 'Sub-period')).toMatchObject({
    title: 'Mars', detail: 'Mars: this shorter stretch may bring more energy for effort and practical steps.',
  });
  expect(feed.tithiGuidance.filter(line => line === 'You can compare times if you plan a journey today.')).toHaveLength(1);
  expect(display.sky?.tiles.filter(tile => tile.title.includes('setting out north'))).toEqual([
    expect.objectContaining({ title: 'Many avoid setting out north on Wednesdays (a traditional rule).' }),
  ]);
  expect(display.moonIcon).toBe('🌒');
  expect(home.feed?.lifeArea?.choghadiya[0]?.startUtc).toBe(feed.sunsetUtc);
  expect(display.choghadiya?.[0]?.time).toBe('5:53 PM');
  const [{ renderToStaticMarkup }, { createElement }, { DayView }] = await Promise.all([
    import('react-dom/server'), import('react'), import('../app/home/day-view'),
  ]);
  const markup = renderToStaticMarkup(createElement(DayView, { locale: 'en', model: display }));
  for (const title of ['Amrit · Supportive', 'Labh · Supportive', 'Shubh · Supportive', 'Chal · Steady',
    'Kaal · Take care', 'Rog · Take care', 'Udveg · Take care']) {
    expect(markup).toContain(title);
  }
  expect(display.sky?.tiles.find(tile => tile.title === 'Dhriti')?.detail)
    .toBe('Until 8:40 AM, then Shula until 9:25 AM, Thu 10 Dec');
}, 30_000);

it('uses Kannada day periods in Home readings and cached ranges', async () => {
  const home = await buildHome(fixture, 'today', 'kn', new Set(), true, 'test', null,
    new Date('2026-12-15T03:00:00Z'), undefined, { areas: ['work'], topics: [], area: 'work' });
  const { liveDayView } = await import('../app/home/day-live');
  const area = home.feed!.lifeArea!;
  expect(JSON.stringify(area)).not.toMatch(/\b[AP]M\b/);
  area.headline = '10:49–11:53 AM';
  area.actions = [{ title: 'Asha', detail: '9:24–10:49 AM' }];
  const display = liveDayView(home, undefined, 'kn', 'work');
  expect(display.day?.verdict).toBe('ಬೆಳಿಗ್ಗೆ 10:49–ಬೆಳಿಗ್ಗೆ 11:53');
  expect(display.actions?.[0].detail).toBe('ಬೆಳಿಗ್ಗೆ 9:24–ಬೆಳಿಗ್ಗೆ 10:49');
}, 30_000);
