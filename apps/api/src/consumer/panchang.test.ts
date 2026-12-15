import { readFileSync } from 'node:fs';
import { createSwissEphemeris } from '@bhava360/ephemeris-swiss';
import { createVedicEngine } from '@bhava360/engine-vedic';
import { beforeAll, expect, it } from 'vitest';
import { parse } from 'yaml';
import { buildPanchang, projectPanchangDay } from './panchang';
import { buildHome } from './home';
import { buildPlanner } from './planner';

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
const kb = new URL('../../../../kb/', import.meta.url);
function yaml(path: string) {
  return parse(readFileSync(new URL(path, kb), 'utf8'));
}
const yogas: string[] = yaml('vedic/panchang/limb-tables.yaml').yoga;
const observations = new Map<string, Date>();

beforeAll(async () => {
  const engine = createVedicEngine(await createSwissEphemeris());
  const start = Date.parse('2026-12-03T06:30:00Z');
  for (let step = 0; step < 70 && observations.size < yogas.length; step++) {
    const now = new Date(start + step * 12 * 3600_000);
    const { yoga } = engine.computePanchang({ ...fixture, instantUtc: now.toISOString() });
    if (!observations.has(yoga.name)) observations.set(yoga.name, now);
  }
}, 30_000);

it.each([['kn', /^\p{Script=Kannada}+$/u], ['hi', /^\p{Script=Devanagari}+$/u]] as const)(
  'uses the %s glossary spelling for all 27 calendar yogas',
  async (locale, script) => {
    const { terms } = yaml(`glossary/locales/${locale}.yaml`);
    expect(observations.size).toBe(27);
    for (const name of yogas) {
      const expected = terms[name.toLowerCase() + '-calendar-yoga'];
      expect(expected, name).toMatch(script);
      const result = await buildPanchang(fixture, locale, new Set(), true, 'test', null, observations.get(name)!);
      expect(result.feed?.yoga.name, name).toBe(expected);
    }
  },
  120_000,
);

it('localizes the Margashirsha month identifier in each supported language', async () => {
  const engine = createVedicEngine(await createSwissEphemeris());
  const day = engine.computePanchang({ ...fixture, instantUtc: '2026-12-09T06:30:00Z' });
  const margashirsha = { ...day, masa: { ...day.masa, name: 'margashirsha' } };
  expect(projectPanchangDay(margashirsha, 'kn').masa).toBe('ಮಾರ್ಗಶಿರ');
  expect(projectPanchangDay(margashirsha, 'en').masa).toBe('Margashirsha');
  expect(projectPanchangDay(margashirsha, 'hi').masa).toBe('मार्गशीर्ष');
});

it('shares all four full traditional intervals with Home and Planning on audit Sunday', async () => {
  const now = new Date('2026-12-05T19:19:00Z');
  const rules = new Set<string>();
  const [panchang, home, planner] = await Promise.all([
    buildPanchang(fixture, 'en', rules, true, 'test', null, now, undefined, false),
    buildHome(fixture, 'today', 'en', rules, true, 'test', null, now),
    buildPlanner(fixture, 'en', rules, true, 'test', null, now),
  ]);
  const windows = panchang.feed!.windows!;
  const homeWindows = home.feed!.times.traditional!;
  const planTimes = planner.feed!.times;
  expect(windows.abhijit).toEqual(homeWindows.abhijit);
  expect(windows.abhijit).toEqual(planTimes.abhijit);
  for (const [key, kind] of [['rahu', 'rahu'], ['yamaganda', 'yama'], ['gulika', 'gulika']] as const) {
    const { startUtc, endUtc } = windows[key];
    expect(homeWindows[key === 'rahu' ? 'rahuKaal' : key]).toEqual({ startUtc, endUtc });
    expect(planTimes.avoid.find(row => row.kind === kind)).toMatchObject({ startUtc, endUtc });
  }
  expect(Date.parse(windows.abhijit!.endUtc)).toBeGreaterThan(Date.parse(planTimes.best!.endUtc));
  expect(home.feed?.panchang.tithi.name).toBe('Dvadashi');
  expect(home.feed?.panchang.nextTithi.name).toBe('Trayodashi');

  expect(panchang.feed!.vara).toBe('Saturday');
  const before = panchang.feed!.varaInterval!;
  expect(Date.parse(before.endUtc) - Date.parse(before.startUtc)).toBeGreaterThan(23 * 3600_000);
  const sunday = await buildPanchang(fixture, 'en', rules, true, 'test', null,
    new Date('2026-12-06T01:00:00Z'), undefined, false);
  expect(sunday.feed!.vara).toBe('Sunday');
  expect(sunday.feed!.varaInterval!.startUtc).toBe(before.endUtc);
}, 30_000);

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
  const { liveDisplay } = await import('../../../web/app/planning/panchang/display');
  const almanac = liveDisplay(panchang, 'en');
  expect(almanac?.copy.panAlso).toContain('Abhijit, the midday period, is traditionally not used on Wednesdays.');
  expect(almanac?.good.map(row => row.label)).not.toContain('Abhijit');
  expect(almanac?.quiet.map(row => row.label)).toContain('Durmuhurta');
  expect(Date.parse(feed.nextYoga!.endUtc)).toBeGreaterThan(Date.parse(feed.nextSunriseUtc!));
  const { liveDayView } = await import('../../../web/app/home/day-live');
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
    import('react-dom/server'), import('react'), import('../../../web/app/home/day-view'),
  ]);
  const markup = renderToStaticMarkup(createElement(DayView, { locale: 'en', model: display }));
  for (const title of ['Amrit · Supportive', 'Labh · Supportive', 'Shubh · Supportive', 'Chal · Steady',
    'Kaal · Take care', 'Rog · Take care', 'Udveg · Take care']) {
    expect(markup).toContain(title);
  }
  expect(display.sky?.tiles.find(tile => tile.title === 'Dhriti')?.detail)
    .toBe('Until 8:40 AM, then Shula until 9:25 AM, Thu 10 Dec');
}, 30_000);

it('uses the observance anchor for December festivals and omits sutak for Asha’s penumbral eclipse', async () => {
  const { buildFestivals } = await import('./festivals');
  const { buildEclipses } = await import('./eclipses');
  const now = new Date('2026-12-09T06:30:00Z');
  const [festivals, eclipses] = await Promise.all([
    buildFestivals(fixture, '2026-12', true, 'test', null, now),
    buildEclipses(fixture, true, 'test', null, now),
  ]);
  expect(festivals.feed?.festivals).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: 'masik-shivaratri', date: '2026-12-07' }),
    expect.objectContaining({ id: 'datta', date: '2026-12-23' }),
    expect.objectContaining({ id: 'purnima', date: '2026-12-24' }),
    expect.objectContaining({ id: 'sankashti', date: '2026-12-26' }),
  ]));
  expect(eclipses.feed?.events).toContainEqual(expect.objectContaining({
    kind: 'lunar', penumbral: true, sutak: null, maximumUtc: expect.stringMatching(/^2027-02-20T23:12/),
  }));
}, 30_000);
