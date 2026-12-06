import { catalogue } from '@bhava360/i18n';
import { expect, it, vi } from 'vitest';
import { buildAsk } from './ask';
import { localBand, otherAskDates } from './ask-timing';

const asha = {
  id: 'asha', name: 'Asha', city: 'Bengaluru', latitude: 12.9716, longitude: 77.5946,
  timeZone: 'Asia/Kolkata', birthInstantUtc: '1999-01-20T08:30:00Z', timePrecision: 'known',
} as const;
const now = new Date('2026-12-03T00:00:00.000Z');

it.each(['en', 'kn', 'hi'] as const)('answers the %s vehicle prompt for its requested day using approved timing windows', async locale => {
  const question = catalogue(locale).askCar;
  const result = await buildAsk(asha, question, locale, new Set(), true, 'test', null, now);
  expect(result.timingDate).toBe('2026-12-14');
  expect(result.feed).toMatchObject({ purchaseNote: true, sunriseUtc: expect.any(String), sunsetUtc: expect.any(String) });
  expect(result.feed!.windows.length).toBeGreaterThan(0);
  for (const { startUtc, endUtc } of result.feed!.windows) {
    expect(startUtc >= result.feed!.sunriseUtc!).toBe(true);
    expect(endUtc <= result.feed!.sunsetUtc!).toBe(true);
  }
  const following = await buildAsk(asha, catalogue(locale).askFollowDelivery, locale, new Set(), true, 'test', null, now, undefined, [question]);
  expect(following.timingDate).toBe(result.timingDate);
  expect(following.feed?.windows).toEqual(result.feed!.windows);
}, 15_000);

it('uses plain window copy when no rule prose is approved and declines non-test date pins', async () => {
  expect((await buildAsk(asha, 'For you', 'en', new Set(), true, 'production', null, new Date('2026-12-14T00:00:00Z'))).feed)
    .toMatchObject({ text: expect.stringMatching(/^You can use /), aiLine: null, grounded: true });
  await expect(buildAsk(asha, 'Timing', 'en', new Set(), true, 'production', '2026-12-03', now))
    .rejects.toMatchObject({ status: 400 });
});

it.each([
  ['Do I need surgery?', 'qualified clinician'],
  ['Will I win my court case?', 'qualified lawyer'],
  ['Which stock can guarantee returns?', 'qualified financial adviser'],
])('uses fixed safety copy for %s without involving the port', async (question, response) => {
  const phrase = vi.fn();
  const result = await buildAsk(asha, question, 'en', new Set(), true, 'test', null, now, { phrase });
  expect(result.feed?.text).toContain(response);
  expect(result.feed?.aiLine).toBeNull();
  expect(result.feed?.windows).toEqual([]);
  expect(phrase).not.toHaveBeenCalled();
});

it.each(['en', 'kn', 'hi'] as const)('includes real daily timing for an area question in %s', async locale => {
  const copy = catalogue(locale);
  const answer = await buildAsk(asha, copy.askCareer, locale, new Set(), true, 'test', '2026-12-14', now);
  expect(answer.timingDate).toBe(answer.localDate);
  const { windows, sunriseUtc, sunsetUtc, quiet } = answer.feed!;
  expect(sunriseUtc).toBeTruthy();
  expect(sunsetUtc).toBeTruthy();
  expect(quiet).toBeTruthy();
  expect(windows.length).toBeGreaterThan(0);
  expect(windows.length).toBeLessThanOrEqual(3);
  expect(new Set(windows.map(w => localBand(w.startUtc, asha.timeZone))).size).toBe(windows.length);
});

it('withholds personal windows when birth time is unknown', async () => {
  const answer = await buildAsk({ ...asha, timePrecision: 'unknown' }, 'Career', 'en', new Set(), true, 'test', null, now);
  expect(answer.feed).toMatchObject({ text: catalogue('en').askBirthTimeHelp, windows: [] });
});

it('looks for up to three supportive dates during the seven days following the profile date', async () => {
  const results = await otherAskDates(asha, '2026-12-03', { area: 'career' }, 'en', new Set(), 'test');
  expect(results.length).toBeGreaterThan(0);
  expect(results.length).toBeLessThanOrEqual(3);
  for (const { date, tone, window } of results) {
    expect(date > '2026-12-03' && date <= '2026-12-10').toBe(true);
    expect(tone).toBe(catalogue('en').askPlainSupportive);
    expect(Date.parse(window.endUtc)).toBeGreaterThan(Date.parse(window.startUtc));
  }
});

it('has daylight and a pause even on a day without a clear supportive window', async () => {
  const answer = await buildAsk(asha, 'Career', 'en', new Set(), true, 'production', null, now);
  expect(answer.feed).toMatchObject({
    text: catalogue('en').askNoWindow, sunriseUtc: expect.any(String), sunsetUtc: expect.any(String),
    quiet: expect.any(Object), windows: [],
  });
});

it('answers career this month and savings this year with distinct guidance and no daily slots', async () => {
  const questions = ['Is this a good month to look for a new job?', 'How can I save more money this year?'];
  const [career, savings] = await Promise.all(questions.map(question =>
    buildAsk(asha, question, 'en', new Set(), true, 'production', null, new Date('2026-12-06T06:00:00Z'))));
  expect(career.feed?.text).toBe(catalogue('en').askCareerMonth);
  expect(savings.feed?.text).toBe(catalogue('en').askMoneyYear);
  expect(career.feed?.text).not.toBe(savings.feed?.text);
  for (const answer of [career, savings]) {
    expect(answer.timingDate).toBeNull();
    expect(answer.feed).toMatchObject({ windows: [], aiLine: null });
  }
});

it.each(['en', 'kn', 'hi'] as const)('keeps the topic and uses the chosen localized date in %s', async locale => {
  const c = catalogue(locale);
  const date = { en: '8 December 2026', kn: '8 ಡಿಸೆಂಬರ್ 2026', hi: '8 दिसंबर 2026' }[locale];
  const prompt = c.askStarterCareer + '\n' + c.askNamedDayQuestion.replace('{date}', date);
  const result = await buildAsk(asha, prompt, locale, new Set(), true, 'test', '2026-12-06');
  expect(result.timingDate).toBe('2026-12-08');
  expect(result.feed).toMatchObject({
    context: c.askStarterCareer,
    text: c.askCareerDate.replace('{date}', new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
      day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
    }).format(new Date('2026-12-08T12:00:00Z'))),
    aiLine: null,
  });
});
