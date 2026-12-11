import { renderToStaticMarkup as render } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { catalogue } from '@bhava360/i18n';
import { message } from '@bhava360/interpretation';
import { DayView } from '../app/home/day-view';
import { HomePicker } from '../app/home/picker';
import { sampleAreaDay } from '../app/home/sample';

it.each(['en', 'kn', 'hi'] as const)('renders the gallery scenarios in %s', locale => {
  const copy = (key: string) => message('modules/home/copy.yaml#messages/' + key, locale);
  for (const [area, unknown] of [
    ['work', false], ['business', false], ['family', false], ['tough', false], ['work', true], [undefined, false],
  ] as const) {
    const html = render(<DayView locale={locale} model={sampleAreaDay(locale, area, unknown, copy)} />);
    expect(html).not.toMatch(/\{\w+\}/);
    expect(html).toContain(catalogue(locale).homeV14Remedies);
  }
});

it('keeps every section in order and marks unavailable sections', () => {
  const html = render(<DayView locale="en" model={{}} retry={() => {}} />);
  const sections = [...html.matchAll(/<section id="home-([^"]+)"[\s\S]*?<\/section>/g)];
  expect(sections.map(section => section[1])).toEqual([
    'answer', 'actions', 'times', 'practices', 'ask', 'week', 'season', 'ahead', 'sky', 'explore',
  ]);
  const c = catalogue('en');
  for (const key of ['homeV15NoAreaReading', 'homeV15NoActions', 'homeV15NoShifts', 'homeV15NoUpcoming',
    'homeV15AskDay', 'homeV15NoSupportiveDays', 'homeAskWork', 'homeAskMoney', 'homeAskFamily'] as const) {
    expect(html).toContain(c[key]);
  }
  expect(html).not.toContain(c.comingSoon);
  expect(html.match(/class="v14-practice-icon"/g)).toHaveLength(5);
  expect(html.replaceAll('&#x27;', "'").split(c.homeV15PracticesUnavailable)).toHaveLength(2);
  expect(html).not.toContain('✦');
});

it('uses the profile choices to select the picker cards and focus chips', () => {
  const html = render(<HomePicker locale="en" initial={{ areas: ['work', 'family'], topics: ['Boss', 'Interview'] }} onSave={() => {}} />);
  expect(html.match(/aria-pressed="true"/g)).toHaveLength(4);
  expect(html).toContain('Show my day · 2 picked');
  expect(html).toContain(catalogue('en').homeV14PickSkip);
});

it('keeps the area choices and focus topics on the device per profile', async () => {
  const { readHomeChoice, writeHomeChoice, homeQuery, visitProfile } = await import('../app/home/choice');
  const entries = new Map<string, string>();
  const storage = {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => { entries.set(key, value); },
  };
  writeHomeChoice(storage, '9000000001', { areas: ['work', 'family'], topics: ['Interview'] });
  writeHomeChoice(storage, '9000000002', { areas: ['business'], topics: ['Deals'] });
  expect(readHomeChoice(storage, '9000000001')).toEqual({ areas: ['work', 'family'], topics: ['Interview'] });
  expect(readHomeChoice(storage, '9000000002')).toEqual({ areas: ['business'], topics: ['Deals'] });
  expect(readHomeChoice(storage, '9000000003')).toBeNull();
  expect(homeQuery(readHomeChoice(storage, '9000000001')!, 'family'))
    .toBe('home?period=today&areas=work%2Cfamily&topics=Interview&area=family');
  visitProfile(storage, '9000000001');
  visitProfile(storage, '9000000002');
  expect(visitProfile(storage, '9000000001')).toEqual(['9000000001', '9000000002']);
});

it('shares the day line and includes only the first name when selected', async () => {
  const { homeShareText } = await import('../app/home/day-actions');
  const line = 'A familiar routine may suit today.';
  expect(homeShareText(line)).toBe(line);
  expect(homeShareText(line, 'Asha Test')).toBe('Asha · ' + line);
});

it('renders the AI marker once, exclusively beside the supplied AI line', () => {
  const html = render(<DayView locale="en" model={{ day: { verdict: 'A familiar routine may suit today.', ai: 'A short update may help.' } }} />);
  expect(html.match(/✦/g)).toHaveLength(1);
  expect(html).toMatch(/today-ai[^>]*>.*✦.*A short update may help\./);
});

it('schedules a reminder through the local Notification API without a network call', async () => {
  const { remindHomeDay } = await import('../app/home/day-actions');
  const notify = vi.fn();
  class LocalNotification {
    static permission = 'granted';
    constructor(title: string, options: NotificationOptions) {
      notify(title, options);
    }
  }
  const network = vi.fn();
  vi.useFakeTimers();
  vi.stubGlobal('Notification', LocalNotification);
  vi.stubGlobal('fetch', network);
  try {
    const startUtc = '2026-12-09T03:50:00Z';
    const endUtc = '2026-12-09T05:16:00Z';
    await remindHomeDay({ startUtc, endUtc }, 'Your good time starts soon', 'A short update may help.', Date.parse(startUtc) - 16 * 60000);
    expect(notify).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(60000);
    expect(notify).toHaveBeenCalledWith('Your good time starts soon', { body: 'A short update may help.' });
    expect(network).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});

it.each(['en', 'kn', 'hi'] as const)('names the Change chip on Home in the %s picker lead', locale => {
  const c = catalogue(locale);
  const home = { en: 'Home', kn: 'ಮುಖಪುಟ', hi: 'होम' };
  const html = render(<HomePicker locale={locale} initial={{ areas: [], topics: [] }} onSave={() => {}} />);
  expect(html).toContain(c.homeV14PickLead);
  expect(c.homeV14PickLead).toContain(c.homeV14Change);
  expect(c.homeV14PickLead).toContain(home[locale]);
  expect(c.homeV14PickLead).not.toMatch(/Settings|ಸೆಟ್ಟಿಂಗ್ಸ್|सेटिंग्स/i);
});

it('renders only the selected area’s AI line and omits a missing line', async () => {
  const { liveDayView } = await import('../app/home/day-live');
  const dto = {
    instantUtc: '2026-12-07T16:00:00Z', timeZone: 'Asia/Kolkata', localDate: '2026-12-07',
    feed: { aiLine: 'A work update may help.', lifeArea: { area: 'family', aiLine: 'A family check-in may help.', windows: [] } },
  } as unknown as Parameters<typeof liveDayView>[0];
  const family = render(<DayView locale="en" model={liveDayView(dto, undefined, 'en', 'family')} />);
  expect(family).toContain('A family check-in may help.');
  expect(family).not.toContain('A work update may help.');
  const work = render(<DayView locale="en" model={liveDayView(dto, undefined, 'en', 'work')} />);
  expect(work).not.toContain('✦');
});

it('shows an upcoming pratyantar change with a real detail and omits an incomplete change', async () => {
  const { liveDayView } = await import('../app/home/day-live');
  const instantUtc = '2026-12-07T16:00:00Z';
  const thisWeek = { from: 'Rahu', lord: 'Jupiter', startUtc: '2026-12-08T03:00:00Z', endUtc: '2026-12-21T04:00:00Z' };
  const data = (change: typeof thisWeek | { from: null }) => ({
    instantUtc, timeZone: 'Asia/Kolkata', localDate: '2026-12-07',
    feed: { dasha: { thisWeek: change } },
  } as unknown as Parameters<typeof liveDayView>[0]);
  const model = liveDayView(data(thisWeek), undefined, 'en', 'work');
  expect(model.periods).toEqual([expect.objectContaining({
    title: 'Rahu → Jupiter', date: expect.stringContaining('Dec 8'), detail: expect.stringContaining('Dec 21'),
  })]);
  const html = render(<DayView locale="en" model={model} />);
  expect(html).toMatch(/Rahu → Jupiter<\/strong><p>This shorter period can run until/);
  expect(liveDayView(data({ ...thisWeek, from: null }), undefined, 'en', 'work').periods).toEqual([]);
  expect(liveDayView(data(thisWeek), undefined, 'en', 'work', thisWeek.startUtc).periods).toEqual([]);
});
