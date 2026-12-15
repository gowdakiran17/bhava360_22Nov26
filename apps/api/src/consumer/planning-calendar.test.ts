import { expect, it } from 'vitest';
import { resolveBirth } from '@bhava360/core';
import { buildEclipses } from './eclipses';
import { buildFestivals } from './festivals';
import { buildPanchang } from './panchang';
import { buildPanchangPlus } from './panchang-plus';

const timeZone = 'Asia/Kolkata';
const asha = {
  id: 'asha', name: 'Asha', city: 'Bengaluru', timeZone, latitude: 12.9716, longitude: 77.5946,
  birthInstantUtc: resolveBirth('1999-01-20', '14:00', timeZone), timePrecision: 'known',
} as const;
const december = '2026-12-03';
const now = new Date(resolveBirth(december, '12:00', timeZone));

it('uses a calendar date in production while restricting the test pin', async () => {
  await expect(buildPanchang(asha, 'en', new Set(), false, 'production', december, now)).rejects.toThrow();
  const data = await buildPanchang(asha, 'en', new Set(), false, 'production', null, now, undefined, false, december);
  expect(data.localDate).toBe(december);
  await expect(buildPanchang(asha, 'en', new Set(), false, 'production', null, now, undefined, false, '2032-01-01')).rejects.toThrow();
});

it('finds the ten December observances in both lunar calendar conventions', async () => {
  for (const convention of ['amanta', 'purnimanta']) {
    const result = await buildFestivals(asha, '2026-12', true, 'test', december, now, convention);
    expect(result.feed?.festivals.map(event => event.id)).toEqual(expect.arrayContaining([
      'utpanna', 'vinayaka', 'vivah', 'subramanya', 'dhanu', 'mokshada', 'hanuman', 'datta', 'christmas', 'sankashti',
    ]));
    const mokshada = result.feed?.festivals.find(event => event.id === 'mokshada');
    expect(Date.parse(mokshada!.parana!.startUtc)).toBeGreaterThanOrEqual(Date.parse(mokshada!.endUtc!));
  }
});

it('returns dated yoga overlaps and limits travel work to two days per call', async () => {
  const yogas = await buildPanchangPlus(asha, 'yogas', 'en', new Set(), true, 'test', december, now);
  expect(yogas.feed?.view).toBe('yogas');
  if (yogas.feed?.view !== 'yogas') throw new Error('Expected yoga overlaps');
  expect(yogas.feed.yogas.length).toBeGreaterThan(0);
  for (const yoga of yogas.feed.yogas) {
    expect(yoga.date >= december).toBe(true);
    expect(Date.parse(yoga.startUtc)).toBeLessThan(Date.parse(yoga.endUtc));
  }
  const travel = await buildPanchangPlus(asha, 'travel', 'en', new Set(), true, 'test', december, now);
  expect(travel.feed).toMatchObject({ view: 'travel', days: [{ date: december }, { date: '2026-12-04' }], next: '2026-12-05' });
});

it('includes a sutak interval for visible eclipses with umbral contact', async () => {
  const result = await buildEclipses(asha, true, 'test', december, now);
  expect(result.feed?.events).toHaveLength(4);
  for (const event of result.feed?.events ?? []) {
    if (!event.visible || event.penumbral) expect(event.sutak).toBeNull();
    else expect(Date.parse(event.firstContactUtc) - Date.parse(event.sutak!.startUtc))
      .toBe((event.kind === 'solar' ? 12 : 9) * 3_600_000);
  }
});
