import { describe, expect, it } from 'vitest';
import { practiceMonday } from './api';

describe('Practices weekday projection', () => {
  it('uses the profile civil weekday across a UTC date boundary', () => {
    expect(practiceMonday(new Date('2026-12-06T20:00:00Z'), 'Asia/Kolkata').toISOString())
      .toBe('2026-12-07T06:30:00.000Z');
  });

  it('keeps the next reviewed Monday available from Tuesday', () => {
    expect(practiceMonday(new Date('2026-12-08T06:30:00Z'), 'Asia/Kolkata').toISOString())
      .toBe('2026-12-14T06:30:00.000Z');
  });
});
