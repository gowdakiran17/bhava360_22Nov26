import { expect, it } from 'vitest';
import { solarCycle } from './solar-cycle';

it('changes solar years at Mesha ingress and wraps after sixty years', () => {
  expect(solarCycle('2026-04-14', 359.999).year).toBe(38);
  expect(solarCycle('2026-04-14', 0).year).toBe(39);
  expect(solarCycle('1987-04-14', 359.999).year).toBe(59);
  expect(solarCycle('2047-04-14', 0).year).toBe(0);
  expect(solarCycle('2027-01-01', 256).year).toBe(39);
});

it('changes ayana at Cancer and Capricorn and season every two signs', () => {
  expect(solarCycle('2026-07-16', 89.99).northward).toBe(true);
  expect(solarCycle('2026-07-16', 90).northward).toBe(false);
  expect(solarCycle('2026-01-14', 269.99).northward).toBe(false);
  expect(solarCycle('2026-01-14', 270).northward).toBe(true);
  for (let sign = 0; sign < 12; sign++) {
    expect(solarCycle('2026-06-01', sign * 30).season).toBe(Math.floor(sign / 2));
  }
});
