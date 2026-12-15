import { clockFormatter } from '@bhava360/i18n';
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
  ['kn', 'ರಾತ್ರಿ 10:35ರಿಂದ ರಾತ್ರಿ 12:10, ಮರುದಿನ'],
  ['hi', 'रात 10:35 से रात 12:10, अगले दिन'],
] as const)('uses a consistent clock in %s', (locale, expected) => {
  expect(timeRangeFormatter(locale, 'Asia/Kolkata')({
    startUtc: '2026-12-05T17:05:00Z', endUtc: '2026-12-05T18:40:00Z',
  })).toBe(expected);
});

it.each([
  ['en', '20 Jan 1999, 2:00 PM'],
  ['kn', '20 ಜನವರಿ 1999, ಮಧ್ಯಾಹ್ನ 2:00'],
  ['hi', '20 जन 1999, दोपहर 2:00'],
] as const)('uses day-month-year and Latin digits in %s', (locale, expected) => {
  const format = localizedDateTime(locale, {
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
  expect(format(new Date('1999-01-20T08:30:00Z'))).toBe(expected);
});

it.each([
  ['03:59', '3:59 AM', 'ರಾತ್ರಿ 3:59', 'रात 3:59'],
  ['04:00', '4:00 AM', 'ಬೆಳಿಗ್ಗೆ 4:00', 'सुबह 4:00'],
  ['11:59', '11:59 AM', 'ಬೆಳಿಗ್ಗೆ 11:59', 'सुबह 11:59'],
  ['12:00', '12:00 PM', 'ಮಧ್ಯಾಹ್ನ 12:00', 'दोपहर 12:00'],
  ['15:59', '3:59 PM', 'ಮಧ್ಯಾಹ್ನ 3:59', 'दोपहर 3:59'],
  ['16:00', '4:00 PM', 'ಸಂಜೆ 4:00', 'शाम 4:00'],
  ['19:59', '7:59 PM', 'ಸಂಜೆ 7:59', 'शाम 7:59'],
  ['20:00', '8:00 PM', 'ರಾತ್ರಿ 8:00', 'रात 8:00'],
  ['23:59', '11:59 PM', 'ರಾತ್ರಿ 11:59', 'रात 11:59'],
  ['00:00', '12:00 AM', 'ರಾತ್ರಿ 12:00', 'रात 12:00'],
])('formats the local boundary %s in all locales', (time, en, kn, hi) => {
  const instant = new Date('2026-12-09T' + time + ':00+05:30');
  for (const [locale, expected] of [['en', en], ['kn', kn], ['hi', hi]] as const) {
    const fields = { timeZone: 'Asia/Kolkata', hour: 'numeric' } as const;
    expect(clockFormatter(locale, fields).format(instant)).toBe(expected);
    expect(localizedDateTime(locale, fields)(instant)).toBe(expected);
  }
});
