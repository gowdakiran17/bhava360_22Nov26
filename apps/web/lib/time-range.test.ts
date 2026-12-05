import { describe, expect, it } from 'vitest';
import { timeRangeFormatter } from './time-range';

describe('local time ranges', () => {
  const range = timeRangeFormatter('en', 'Asia/Kolkata');
  it('compares dates in the profile zone and labels the next day', () => {
    expect(range({ startUtc: '2026-12-05T17:05:00Z', endUtc: '2026-12-05T18:40:00Z' }))
      .toBe('10:35 PM to 12:10 AM, next day');
    expect(range({ startUtc: '2026-12-05T18:40:00Z', endUtc: '2026-12-06T01:00:00Z' }))
      .toBe('12:10 AM to 6:30 AM');
  });

  it.each([
    ['2026-12-19T16:39:00Z', '2026-12-20T14:45:00Z', '10:09 PM', '8:15 PM'],
    ['2026-12-21T12:06:00Z', '2026-12-22T08:54:00Z', '5:36 PM', '2:24 PM'],
  ])('adds calendar dates to the observed festival range', (startUtc, endUtc, start, end) => {
    expect(range({ startUtc, endUtc }, true)).toMatch(new RegExp(`Dec \\d+ ${start} to Dec \\d+ ${end}`));
  });

  it.each([['kn', 'ಮರುದಿನ'], ['hi', 'अगले दिन']] as const)('uses the %s next-day label', (locale, label) => {
    expect(timeRangeFormatter(locale, 'Asia/Kolkata')({
      startUtc: '2026-12-05T17:05:00Z', endUtc: '2026-12-05T18:40:00Z',
    })).toContain(label);
  });
});
