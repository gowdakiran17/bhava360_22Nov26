import { expect, it } from 'vitest';
import { solarLabels } from './solar-labels';

it.each(['en', 'kn', 'hi'] as const)('covers the complete sixty-year cycle in %s', locale => {
  const years = Array.from({ length: 60 }, (_, year) =>
    solarLabels({ year, season: 0, northward: true }, locale));
  expect(new Set(years).size).toBe(60);
  expect(solarLabels(null, locale)).toBeNull();
  for (let season = 0; season < 6; season++) {
    for (const northward of [true, false]) {
      const line = solarLabels({ year: 39, season, northward }, locale)!;
      expect(line).not.toContain('undefined');
      if (locale !== 'en') expect(line).not.toMatch(/[a-z]/i);
    }
  }
});
