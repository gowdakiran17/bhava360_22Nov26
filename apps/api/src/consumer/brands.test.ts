import { expect, it, vi } from 'vitest';
import type { PhrasingPort } from '@bhava360/ai';
import { brandCatalogue, brandCategories, carBrand } from './brands-data';
import { resolveCarNakshatra, starForSound } from './brand-sounds';
import { carBrandNakshatras } from './car-brand-nakshatra';
import { buildBrands, brandsReadingId, type BrandsDTO } from './brands';

const civil = { timeZone: 'Asia/Kolkata', timePrecision: 'known' } as const;
const asha = { ...civil, id: 'asha', name: 'Asha', city: 'Bengaluru', latitude: 12.9716, longitude: 77.5946, birthInstantUtc: '1999-01-20T08:30:00Z' };
const meera = { ...civil, id: 'meera', name: 'Meera', city: 'Delhi', latitude: 28.6139, longitude: 77.209, birthInstantUtc: '2001-12-21T17:00:00Z' };

const date = '2026-12-03';
const group = (data: BrandsDTO) => data.feed?.rows.find(({ row }) => row[0] === 'Samsung')?.group;

it('groups every brand across all eight categories using the active birth star', async () => {
  const build = (profile: typeof asha) => Promise.all(brandCategories.map(category =>
    buildBrands(profile, category, 'en', new Set(), true, 'test', date)));
  const [a, m] = await Promise.all([build(asha), build(meera)]);
  expect(a[0]).toMatchObject({ profileId: 'asha', localDate: date, instantUtc: date + 'T06:30:00Z' });
  expect(a[0].feed?.birthStar).toBe('Shatabhisha');
  expect(m[0].feed?.birthStar).toBe('Purva Bhadrapada');
  for (const results of [a, m]) {
    for (const result of results) {
      expect(result.feed?.rows.length).toBeGreaterThan(0);
      expect(result.feed?.rows.every(({ group }) => group !== null)).toBe(true);
    }
  }
  expect(a[1].feed?.rows.map(({ group }) => group)).not.toEqual(m[1].feed?.rows.map(({ group }) => group));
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
  expect(group(approved)).toMatch(/good|neutral|skip/);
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

it('uses the authoritative car placements and changes detail guidance with the active chart', async () => {
  const detail = (profile: typeof asha) =>
    buildBrands(profile, 'cars', 'en', new Set(), true, 'test', date, undefined, undefined, { brand: 'toyota' });
  const [a, m] = await Promise.all([detail(asha), detail(meera)]);
  const expected = {
    'Toyota': 'skip', 'Hyundai': 'skip', 'Audi': 'skip', 'Jeep': 'good', 'Kia': 'good',
    'Maruti': 'skip', 'Citroën': 'neutral', 'Suzuki': 'neutral', 'Renault': 'neutral',
  };
  expect(Object.fromEntries(a.feed!.rows.filter(({ row }) => Object.hasOwn(expected, row[0]))
    .map(({ row, group }) => [row[0], group]))).toEqual(expected);
  expect(a.feed!.rows.every(({ group }) => group !== null)).toBe(true);
  expect(a.feed?.rows.map(row => row.group)).not.toEqual(m.feed?.rows.map(row => row.group));
  expect(a.feed?.detail?.why).toMatch(/“To”.*Toyota.*may/);
  expect(m.feed?.detail?.why).not.toEqual(a.feed?.detail?.why);
  expect(a.feed?.detail?.brandNakshatra).toEqual({ name: 'Uttara Phalguni', pada: 2 });
  expect(a.feed).toMatchObject({ rising: 'Taurus', moon: 'Aquarius' });
  expect(a.feed?.detail?.colours?.rising).toContain('Venus');
  expect(a.feed?.detail?.colours?.moon).toContain('Saturn');
  expect(a.feed?.detail?.colours).not.toEqual(m.feed?.detail?.colours);
  expect(a.feed?.detail?.day).toBeTruthy();
  for (const windows of [a.feed?.detail?.day, m.feed?.detail?.day]) {
    for (const { start, end } of [...(windows?.windows ?? []), ...(windows?.alternatives ?? [])]) {
      expect(Date.parse(start)).toBeLessThan(Date.parse(end));
      expect(start.slice(0, 10) >= date).toBe(true);
    }
  }
  for (const data of [a, m]) {
    const slugs = data.feed!.rows.map(({ row }) => row[3]);
    expect(new Set(slugs).size).toBe(68);
    expect(slugs.every(slug => slug && carBrand(slug))).toBe(true);
    for (const models of Object.values(data.feed!.models!)) {
      expect(models.every(([, , , group]) => group)).toBe(true);
    }
    expect(JSON.stringify(data.feed?.detail)).not.toMatch(/%|\b(?:scores?|percentages?|fear|danger|doomed|gems?|gemstones?|remedies|tara|nakshatra)\b/i);
  }
});

it('keeps name sounds when a missing birth time makes the Moon star uncertain', async () => {
  const result = await buildBrands({ ...asha, timePrecision: 'unknown' }, 'cars', 'en', new Set(), true, 'test', date);
  expect(result.feed?.birthStar).toBeNull();
  expect(result.feed?.rows).toHaveLength(68);
  expect(result.feed?.rows.every(({ row, group }) => row[1] && group === null)).toBe(true);
});

it('resolves every car to its product-owner placement or the name-sound fallback', () => {
  expect(Object.keys(carBrandNakshatras)).toHaveLength(66);
  expect(brandCatalogue.cars).toHaveLength(68);
  for (const { row } of brandCatalogue.cars) {
    expect(resolveCarNakshatra(row)).toMatchObject({ star: expect.any(String), pada: expect.any(Number) });
    expect(resolveCarNakshatra(row)!.pada).toBeGreaterThanOrEqual(1);
    expect(resolveCarNakshatra(row)!.pada).toBeLessThanOrEqual(4);
  }
  const expected = [
    ['toyota', 'uttara-phalguni', 2], ['hyundai', 'pushya', 1], ['audi', 'krittika', 1],
    ['jeep', 'shravana', 2], ['kia', 'dhanishta', 2],
  ] as const;
  for (const [slug, star, pada] of expected) {
    expect(resolveCarNakshatra(carBrand(slug)!)).toEqual({ star, pada });
  }
  for (const slug of ['mg', 'byd']) {
    const row = carBrand(slug)!;
    expect(Object.hasOwn(carBrandNakshatras, slug)).toBe(false);
    expect(resolveCarNakshatra(row)).toEqual(starForSound(row[1]));
  }
});
