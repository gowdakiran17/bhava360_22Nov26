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
  for (const [markup, id] of sections) {
    if (id !== 'explore') expect(markup).toContain(catalogue('en').comingSoon);
  }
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
