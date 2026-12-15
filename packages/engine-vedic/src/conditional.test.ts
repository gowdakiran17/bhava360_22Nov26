import { expect, it } from 'vitest';
import { loadCatalogue } from './catalogue';
import { conditionalSeed, conditionalSystems, eligible } from './conditional';

const kb = loadCatalogue();
const chart = { rising: 0, sun: 0, moon: 10, day: true, ownerPosition: (s: number) => s === 9 ? 9 : 6 };

it.each(conditionalSystems)('checks the %s eligibility and clock data', system => {
  const table = kb.resources[`vedic/dashas/conditional/${system}.yaml`];
  const rising = system === 'dwadasottari' ? 5 : system === 'panchottari' ? 8 : 0;
  expect(eligible(table.gate, { ...chart, rising })).toBe(true);
  const miss = { rising: 18, sun: 30, moon: 50, day: true, ownerPosition: () => 2 };
  expect(eligible(table.gate, miss)).toBe(false);
  expect(table.years.reduce((a: number, b: number) => a + b, 0)).toBe(table.cycle_years);
  for (let star = 0; star < 27; star++) {
    const seed = conditionalSeed(table, (star + 0.5) * 40 / 3);
    expect(table.order[seed.first]).toBeTruthy();
    expect(seed.fraction).toBeGreaterThanOrEqual(0);
    expect(seed.fraction).toBeLessThan(1);
  }
});

it('withholds sect-dependent results without sunrise data', () => {
  expect(eligible('hora-matches-sect', { ...chart, day: null })).toBeNull();
});
