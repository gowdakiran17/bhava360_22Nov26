import { expect, it } from 'vitest';
import { loadCatalogue } from './catalogue';
import { ashtottariSeed } from './ashtottari';
import { lunarTimeline } from './dasha-common';

const table = loadCatalogue().resources['vedic/dashas/ashtottari/periods.yaml'];

it('applies the natal exclusion before the angular and trinal gate', () => {
  expect(ashtottariSeed(table, 20, 0, 0, 0)).toBeNull();
  expect(ashtottariSeed(table, 20, 0, 30, 60)).toBeNull();
  expect(ashtottariSeed(table, 20, 0, 30, 30)).not.toBeNull();
});

it('wraps the final lunar arc and starts each new arc on its left edge', () => {
  const seed = (minutes: number) => ashtottariSeed(table, minutes / 60, 0, 30, 30);
  expect(seed(0)?.first).toBe(6); // Rahu spans the zodiac wrap, Venus starts at 1600′.
  for (const [i, edge] of [4000, 7200, 9600, 12800, 15200, 17600, 20000, 23200].entries()) {
    expect(seed(edge % 21600)?.first).toBe(i);
    expect(seed((edge - 1) % 21600)?.first).toBe((i + 7) % 8);
  }
});

it('starts with the successor and closes every sub-period sequence at the parent end', () => {
  const order: string[] = table.order;
  const weights = Object.fromEntries(order.map((key, i) => [key, Number(table.years[i])]));
  const rows = lunarTimeline(2451545, 365.25, 0, order, weights, 108, 1, 1);
  for (const [i, row] of rows.entries()) {
    expect(row.children).toHaveLength(8);
    expect(row.children![0]).toMatchObject({ lord: order[(i + 1) % 8], startUtc: row.startUtc });
    expect(row.children![7]).toMatchObject({ lord: row.lord, endUtc: row.endUtc });
  }
});
