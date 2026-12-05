import { catalogue } from '@bhava360/i18n';
import { afterEach, expect, it, vi } from 'vitest';
import { askDayQuestion, askHref, askTopics, takeAskPrefill } from './prefill';

afterEach(() => vi.unstubAllGlobals());

it.each(['en', 'kn', 'hi'] as const)('keeps a localized draft for one arrival in %s', locale => {
  const prompt = askDayQuestion(locale, '2026-12-08');
  const location = { href: 'https://example.test' + askHref(locale, prompt) + '#composer' };
  const history = {
    state: { fixture: true },
    replaceState: vi.fn((_state, _title, url: URL) => { location.href = url.href; }),
  };
  vi.stubGlobal('window', { location, history });
  expect(takeAskPrefill()).toBe(prompt);
  expect(location.href).toBe('https://example.test/ask?lang=' + locale + '#composer');
  expect(history.replaceState).toHaveBeenCalledWith(history.state, '', expect.any(URL));
  expect(takeAskPrefill()).toBeUndefined();
  expect(history.replaceState).toHaveBeenCalledTimes(1);
});

it.each(['en', 'kn', 'hi'] as const)('provides five full topic starters in %s', locale => {
  const c = catalogue(locale);
  const [overview, ...topics] = askTopics(locale);
  expect(overview).toEqual({ label: c.askForYou });
  expect(topics.map(topic => topic.label)).toEqual([c.askCareer, c.askMoney, c.askLove, c.askHealth, c.askTiming]);
  for (const { label, prompt } of topics) {
    expect(prompt).not.toBe(label);
    expect(prompt).toMatch(/\?$/);
  }
});
