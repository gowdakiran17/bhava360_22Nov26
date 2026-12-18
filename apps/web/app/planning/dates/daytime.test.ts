import { expect, it } from 'vitest';
import { daytimeWindow } from './live-results';

it('keeps only complete local daytime windows, including both boundaries', () => {
  const check = (start: string, end: string, next = false) => daytimeWindow({
    startLocal: '2026-12-01T' + start + '+05:30',
    endLocal: (next ? '2026-12-02T' : '2026-12-01T') + end + '+05:30',
  });
  expect(check('06:00:00', '18:00:00')).toBe(true);
  expect(check('05:59:59', '12:00:00')).toBe(false);
  expect(check('10:00:00', '18:00:01')).toBe(false);
  expect(check('17:00:00', '08:00:00', true)).toBe(false);
});
