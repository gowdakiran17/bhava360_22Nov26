import { describe, expect, it } from 'vitest';
import { localizedDateTime, timeRangeFormatter } from './time-range';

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
    expect(range({ startUtc, endUtc }, true)).toMatch(new RegExp(`\\d+ Dec ${start} to \\d+ Dec ${end}`));
  });

  it.each([['kn', 'ಮರುದಿನ'], ['hi', 'अगले दिन']] as const)('uses the %s next-day label', (locale, label) => {
    expect(timeRangeFormatter(locale, 'Asia/Kolkata')({
      startUtc: '2026-12-05T17:05:00Z', endUtc: '2026-12-05T18:40:00Z',
    })).toContain(label);
  });
});

it.each([
  ['en', '10:35 PM to 12:10 AM, next day'],
  ['kn', '22:35 ರಿಂದ 0:10, ಮರುದಿನ'],
  ['hi', '22:35 से 0:10, अगले दिन'],
] as const)('uses a consistent clock in %s', (locale, expected) => {
  expect(timeRangeFormatter(locale, 'Asia/Kolkata')({
    startUtc: '2026-12-05T17:05:00Z', endUtc: '2026-12-05T18:40:00Z',
  })).toBe(expected);
});

it.each([
  ['en', '20 Jan 1999, 2:00 PM'],
  ['kn', '20 ಜನವರಿ 1999, 14:00'],
  ['hi', '20 जनवरी 1999, 14:00'],
] as const)('uses day-month-year and Latin digits in %s', (locale, expected) => {
  const format = localizedDateTime(locale, {
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
  expect(format(new Date('1999-01-20T08:30:00Z'))).toBe(expected);
});
