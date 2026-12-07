import { expect, it, vi } from 'vitest';
import type { PhrasingPort } from '@bhava360/ai';
import { brandCatalogue, brandCategories, carBrand } from './brands-data';
import { resolveCarNakshatra, starForSound } from './brand-sounds';
import { carBrandNakshatras } from './car-brand-nakshatra';
import { carRuleChain } from './car-activation';
import { getVedicEngine } from './runtime';
import { buildBrands, brandsReadingId, type BrandsDTO } from './brands';

const civil = { timeZone: 'Asia/Kolkata', timePrecision: 'known' } as const;
const asha = { ...civil, id: 'asha', name: 'Asha', city: 'Bengaluru', latitude: 12.9716, longitude: 77.5946, birthInstantUtc: '1999-01-20T08:30:00Z' };
const meera = { ...civil, id: 'meera', name: 'Meera', city: 'Delhi', latitude: 28.6139, longitude: 77.209, birthInstantUtc: '2001-12-21T17:00:00Z' };

const date = '2026-12-03';
const group = (data: BrandsDTO) => data.feed?.rows.find(({ row }) => row[0] === 'Samsung')?.group;

it('groups cars by chart activation and keeps birth-star matching in the other categories', async () => {
  const build = (profile: typeof asha) => Promise.all(brandCategories.map(category =>
    buildBrands(profile, category, 'en', new Set(), true, 'test', date)));
  const [a, m] = await Promise.all([build(asha), build(meera)]);
  expect(a[0]).toMatchObject({ profileId: 'asha', localDate: date, instantUtc: date + 'T06:30:00Z' });
  expect(a[1].feed?.birthStar).toBe('Shatabhisha');
  expect(m[1].feed?.birthStar).toBe('Purva Bhadrapada');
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

it('recomputes Asha’s chart and activates Toyota’s 5th and Maruti’s 4th cusp', async () => {
  const detail = (brand: string) =>
    buildBrands(asha, 'cars', 'en', new Set(), true, 'test', date, undefined, undefined, { brand });
  const [toyota, maruti, kia, audi] = await Promise.all(['toyota', 'maruti', 'kia', 'audi'].map(detail));
  const natal = (await getVedicEngine()).computeFacts(asha);
  expect(natal.lagna?.longitude).toBeCloseTo(37.58, 2);
  expect(natal.lagna).toMatchObject({ nakshatra: { name: 'Krittika' }, pada: 4 });
  expect(natal.grahas.moon).toMatchObject({ sign: 11, nakshatra: { name: 'Shatabhisha' }, pada: 1 });
  expect(toyota.feed?.detail).toMatchObject({
    name: 'Toyota', sound: 'To', star: 'Uttara Phalguni', pada: 2, sign: 'Virgo', lord: 'Sun',
    activation: { hit: 'cusp', house: 5, band: 'supportive', planets: [], lordHouses: [4],
      gate: 'comfortable', venusHouse: 9, careHouses: [], chart: { lagna: 'Taurus' } },
  });
  expect(carRuleChain(carBrand('toyota')!, natal)).toContain(
    'Equal cusp from the rising degree: house 5, 7.58°, Uttara Phalguni pada 4 (same star).',
  );
  expect(maruti.feed?.detail).toMatchObject({
    name: 'Maruti', sound: 'Ma', star: 'Magha', pada: 1, sign: 'Leo', lord: 'Ketu',
    activation: { hit: 'cusp', house: 4, band: 'supportive', planets: [], lordHouses: [] },
  });
  expect(kia.feed?.detail?.activation).toMatchObject({
    hit: 'planet', house: 9, band: 'steady', planets: [{ planet: 'Ketu', house: 9 }, { planet: 'Venus', house: 9 }],
  });
  expect(audi.feed?.detail?.activation).toMatchObject({ hit: 'lagna', house: 1, band: 'supportive' });
  const rows = toyota.feed!.rows;
  const expected = { Toyota: 'supportive', Maruti: 'supportive', Mahindra: 'supportive', Audi: 'supportive',
    Suzuki: 'supportive', Hyundai: 'steady', Jeep: 'steady', Kia: 'steady' };
  expect(Object.fromEntries(rows.filter(({ row }) => Object.hasOwn(expected, row[0]))
    .map(({ row, group }) => [row[0], group]))).toEqual(expected);
  expect(new Set(rows.map(({ row }) => row[2])).size).toBe(68);
  expect(rows.every(({ row, group }) => row.length === 3 && carBrand(row[2]!) && group)).toBe(true);
  expect(JSON.stringify(toyota.feed)).not.toMatch(/longitude|ruleChain|go_gently|vedic\.|birthInstantUtc/i);
});

it('uses Take care only when a difficult activated house contains a strong malefic', async () => {
  const cars = await buildBrands(asha, 'cars', 'en', new Set(), true, 'test', date);
  expect(cars.feed!.rows.some(row => row.group === 'take_care')).toBe(false);
  expect(cars.feed!.rows.find(({ row }) => row[2] === 'hyundai')?.group).toBe('steady');
  const kabir = {
    ...civil, id: 'kabir', name: 'Kabir', city: 'Mumbai', latitude: 19.076, longitude: 72.8777,
    birthInstantUtc: '1978-06-09T01:45:00Z',
  };
  const result = await buildBrands(kabir, 'cars', 'en', new Set(), true, 'test', date, undefined, undefined, { brand: 'maruti' });
  expect(result.feed?.detail?.activation).toMatchObject({ house: 3, band: 'take_care', careHouses: [3] });
  expect(result.feed?.rows.find(({ row }) => row[2] === 'maruti')?.group).toBe('take_care');
  const other = await buildBrands(meera, 'cars', 'en', new Set(), true, 'test', date);
  expect(cars.feed!.rows.map(({ group }) => group)).not.toEqual(other.feed!.rows.map(({ group }) => group));
});

it('keeps only the name placement and lord when birth time is unknown', async () => {
  const result = await buildBrands({ ...asha, timePrecision: 'unknown' }, 'cars', 'en', new Set(), true,
    'test', date, undefined, undefined, { brand: 'toyota' });
  expect(result.feed?.birthStar).toBeNull();
  expect(result.feed?.rows).toHaveLength(68);
  expect(result.feed?.rows.every(({ row, group }) => row[1] && group === null)).toBe(true);
  expect(result.feed?.detail).toEqual({
    name: 'Toyota', sound: 'To', star: 'Uttara Phalguni', pada: 2, sign: 'Virgo', lord: 'Sun', activation: null,
  });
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
