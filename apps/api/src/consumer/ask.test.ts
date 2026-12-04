import { catalogue } from '@bhava360/i18n';
import { expect, it, vi } from 'vitest';
import { buildAsk } from './ask';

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

it('keeps unapproved rule prose unavailable and declines non-test date pins', async () => {
  expect((await buildAsk(asha, 'For you', 'en', new Set(), true, 'production', null, now)).feed)
    .toMatchObject({ text: null, aiLine: null, grounded: false });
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
