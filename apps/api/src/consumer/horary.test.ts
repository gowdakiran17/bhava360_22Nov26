import { expect, it } from 'vitest';
import { horaryQuestion } from '@bhava360/i18n';
import { horaryOptions, parseHorary } from './horary';

it.each(['en', 'kn', 'hi'] as const)('recognises only complete prompts in %s', locale => {
  for (const category of ['job', 'exam', 'lost-item', 'marriage'] as const) {
    for (const number of [undefined, 1, 249]) {
      const q = horaryQuestion(locale, category, number);
      expect(parseHorary(q, locale)).toEqual({ category, number });
      expect(parseHorary(q + ' · extra', locale)).toBeNull();
    }
    for (const number of [0, 250, -1, 3.5]) {
      expect(parseHorary(horaryQuestion(locale, category, number), locale)).toBeNull();
    }
  }
});

it('keeps unapproved topics and methods unavailable', () => {
  const approved = new Set(['vedic.prashna.job', 'vedic.prashna.kp-horary']);
  expect(horaryOptions(approved)).toBeNull();
  for (const item of ['promised', 'denied', 'mixed', 'mixed-signals', 'cusp-unavailable'])
    approved.add('kp.judgement.' + item);
  expect(horaryOptions(approved)).toEqual({ categories: ['job'], standard: false, kp: true });
});
