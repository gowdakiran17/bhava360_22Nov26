import { expect, it, vi } from 'vitest';
import type { PhrasingPort } from '@bhava360/ai';
import { buildBrands, brandsReadingId, type BrandsDTO } from './brands';

const civil = { timeZone: 'Asia/Kolkata', timePrecision: 'known' } as const;
const asha = { ...civil, id: 'asha', name: 'Asha', city: 'Bengaluru', latitude: 12.9716, longitude: 77.5946, birthInstantUtc: '1999-01-20T08:30:00Z' };
const meera = { ...civil, id: 'meera', name: 'Meera', city: 'Delhi', latitude: 28.6139, longitude: 77.209, birthInstantUtc: '2001-12-21T17:00:00Z' };

const date = '2026-12-03';
const group = (data: BrandsDTO) => data.feed?.rows.find(({ row }) => row[0] === 'Samsung')?.group;

it('changes Samsung’s group with the birth star and keeps all unmapped brands pending', async () => {
  const [a, m] = await Promise.all([asha, meera].map(profile =>
    buildBrands(profile, 'mobiles', 'en', new Set(), true, 'test', date)));
  expect(a).toMatchObject({ profileId: 'asha', localDate: date, instantUtc: date + 'T06:30:00Z' });
  expect(a.feed?.birthStar).toBe('Shatabhisha');
  expect(m.feed?.birthStar).toBe('Purva Bhadrapada');
  expect([group(a), group(m)]).toEqual(['neutral', 'good']);
  expect(a.feed?.rows).toHaveLength(15);
  for (const result of [a, m]) {
    expect(result.feed?.rows.filter(({ group }) => group !== null).map(({ row }) => row[0])).toEqual(['Samsung']);
  }
  const cars = await buildBrands(asha, 'cars', 'en', new Set(), true, 'test', date);
  expect(cars.feed?.rows).toHaveLength(19);
  expect(cars.feed?.rows.every(({ group }) => group === null)).toBe(true);
  expect(JSON.stringify(a)).not.toMatch(/"score"|"count"|"number"|"rule"|"tara"|vedic\./i);
});

it('keeps the catalog while approval is pending and allows pinning only in test', async () => {
  const now = new Date('2026-12-02T22:00:00Z');
  const denied = await buildBrands(asha, 'mobiles', 'hi', new Set(), true, 'development', null, now);
  expect(denied.localDate).toBe(date);
  expect(denied.feed?.birthStar).toMatch(/\p{Script=Devanagari}/u);
  expect(denied.feed?.rows.every(entry => entry.group === null)).toBe(true);
  expect(denied.feed?.aiLine).toBeNull();
  const approved = await buildBrands(asha, 'mobiles', 'kn', new Set([brandsReadingId]), true, 'development', null, now);
  expect(approved.feed?.rising).toMatch(/\p{Script=Kannada}/u);
  expect(approved.feed?.moon).toMatch(/\p{Script=Kannada}/u);
  expect(group(approved)).toBe('neutral');
  await expect(buildBrands(asha, 'cars', 'en', new Set(), true, 'development', date)).rejects.toMatchObject({ status: 400 });
  await expect(buildBrands(asha, 'cars', 'en', new Set(), true, 'test', '2026-02-30')).rejects.toMatchObject({ status: 400 });
  const disabled = await buildBrands(asha, 'cars', 'en', new Set(), false, 'test', date);
  expect(disabled.feed).toBeNull();
});

it('only phrases approved public copy through the provided port', async () => {
  const phrase = vi.fn<PhrasingPort['phrase']>(async () => ({ text: 'You can consider how a name feels alongside reviews.', attribution: '✦ AI' }));
  const port = { phrase } satisfies PhrasingPort;
  const blocked = await buildBrands(asha, 'mobiles', 'en', new Set(), true, 'development', null, undefined, port);
  expect(blocked.feed?.aiLine).toBeNull();
  expect(phrase).not.toHaveBeenCalled();
  const approved = await buildBrands(asha, 'mobiles', 'en', new Set(), true, 'test', date, undefined, port);
  expect(approved.feed?.aiLine).toBe('You can consider how a name feels alongside reviews.');
  expect(phrase).toHaveBeenCalledTimes(1);
  const unsafePort = {
    async phrase() {
      return { text: 'You can count the name sounds alongside reviews.', attribution: '✦ AI' as const };
    },
  };
  const unsafe = await buildBrands(asha, 'mobiles', 'en', new Set(), true, 'test', date, undefined, unsafePort);
  expect(unsafe.feed?.aiLine).toBeNull();
  expect(unsafe.feed?.intro).toBe('A name match can be a light guide alongside price, reviews and what you need.');
});
