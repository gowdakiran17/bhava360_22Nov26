import { expect, it, vi } from 'vitest';
import type { PhrasingPort } from '@bhava360/ai';
import { brandCatalogue, brandCategories, carBrand } from './brands-data';
import { resolveCarNakshatra, starForSound } from './brand-sounds';
import { carBrandNakshatras } from './car-brand-nakshatra';
import { activateCar, carActivationContext, carRuleChain } from './car-activation';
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
    hit: 'sign', house: 2, band: 'steady', planets: [],
  });
  expect(audi.feed?.detail?.activation).toMatchObject({ hit: 'lagna', house: 1, band: 'supportive' });
  const rows = toyota.feed!.rows;
  const expected = { Toyota: 'supportive', Maruti: 'supportive', Mahindra: 'supportive', Audi: 'supportive',
    Suzuki: 'supportive', Hyundai: 'take_care', Jeep: 'supportive', Kia: 'steady' };
  expect(Object.fromEntries(rows.filter(({ row }) => Object.hasOwn(expected, row[0]))
    .map(({ row, group }) => [row[0], group]))).toEqual(expected);
  expect(new Set(rows.map(({ row }) => row[2])).size).toBe(68);
  expect(rows.every(({ row, group }) => row.length === 3 && carBrand(row[2]!) && group)).toBe(true);
  expect(JSON.stringify(toyota.feed)).not.toMatch(/longitude|ruleChain|go_gently|vedic\.|birthInstantUtc/i);
});

it('keeps Take care on the primary 3rd, 6th or 8th house and recomputes the fit for each profile', async () => {
  const cars = await buildBrands(asha, 'cars', 'en', new Set(), true, 'test', date);
  const other = await buildBrands(meera, 'cars', 'en', new Set(), true, 'test', date);
  const rows = cars.feed!.rows;
  const grouped = (band: string) => rows.filter(row => row.group === band);
  expect(grouped('supportive')).toHaveLength(30);
  expect(grouped('steady')).toHaveLength(29);
  expect(grouped('take_care').map(({ row }) => row[0]).sort()).toEqual(['DC', 'DS', 'Dacia', 'Daewoo', 'Datsun', 'Dodge', 'Honda', 'Hudson', 'Hyundai']);
  for (const row of rows) {
    if (!('house' in row)) throw new Error('Expected car row');
    if (row.house === 12) expect(row.group).toBe('steady');
    if (row.group === 'take_care') expect([3, 6, 8]).toContain(row.house);
    expect(row.hit).toBeTruthy();
  }
  expect(rows.filter((row, index) => row.group !== other.feed!.rows[index].group).length).toBeGreaterThanOrEqual(10);
});

const ashaPlacements = [
  ['maruti', 'Magha', 1, 'Leo', 'cusp', 4, 3, 'supportive', 'Ketu', 9, 'Capricorn', [], { planet: 'Saturn', rules: [9, 10] }],
  ['tata-motors', 'Purva Phalguni', 2, 'Leo', 'sign', 4, null, 'steady', 'Venus', 9, 'Capricorn', [1, 6], null],
  ['toyota', 'Uttara Phalguni', 2, 'Virgo', 'cusp', 5, 4, 'supportive', 'Sun', 9, 'Capricorn', [4], null],
  ['hyundai', 'Pushya', 1, 'Cancer', 'cusp', 3, 2, 'take_care', 'Saturn', 12, 'Aries', [9, 10], null],
  ['kia', 'Mrigashira', 4, 'Gemini', 'sign', 2, null, 'steady', 'Mars', 6, 'Libra', [7, 12], null],
  ['skoda', 'Purva Bhadrapada', 2, 'Aquarius', 'planet', 11, null, 'supportive', 'Jupiter', 11, 'Pisces', [8, 11], null],
  ['chevrolet', 'Ashwini', 2, 'Aries', 'cusp', 12, 3, 'steady', 'Ketu', 9, 'Capricorn', [], { planet: 'Saturn', rules: [9, 10] }],
  ['renault', 'Swati', 2, 'Libra', 'cusp', 6, 1, 'steady', 'Rahu', 3, 'Cancer', [], { planet: 'Moon', rules: [3] }],
  ['audi', 'Krittika', 1, 'Aries', 'lagna', 1, 4, 'supportive', 'Sun', 9, 'Capricorn', [4], null],
] as const;

it.each(ashaPlacements)('places Asha’s %s by VB-06 to VB-08', async (
  slug, star, pada, sign, hit, house, cuspPada, band, planet, lordHouse, lordSign, rules, via,
) => {
  const { feed } = await buildBrands(asha, 'cars', 'en', new Set(), true, 'test', date, undefined, undefined, { brand: String(slug) });
  const occupants = {
    skoda: [{ planet: 'Jupiter', house: 11, pada: 4, samePada: false }],
    chevrolet: [{ planet: 'Saturn', house: 12, pada: 2, samePada: true }],
  };
  expect(feed?.detail).toMatchObject({
    star, pada, sign, activation: {
      hit, house, cusp: cuspPada ? { house, pada: cuspPada, samePada: false } : null, band,
      lord: { planet, house: lordHouse, sign: lordSign, rules, via },
      planets: occupants[slug as keyof typeof occupants] ?? [],
      gate: 'comfortable', gateDetail: { venus: { house: 9, sign: 'Capricorn' }, fourthLord: { planet: 'Sun', house: 9 }, contacts: [{ planet: 'Ketu', placement: 'venus_sign' }] },
      care: band === 'take_care' ? [{ planet: 'Rahu', house: 3, why: 'enemy_sign' }] : [],
    },
  });
  expect(JSON.stringify(feed)).not.toMatch(/"(?:longitude|ruleChain|score|tara)"|vedic\./i);
});

it('uses the selected profile for the MG placement notes', async () => {
  const read = (profile: typeof asha) => buildBrands(profile, 'cars', 'en', new Set(), true,
    'test', date, undefined, undefined, { brand: 'mg' });
  const [first, second] = await Promise.all([read(asha), read(meera)]);
  const ketuNearVenus = { planet: 'Ketu', placement: 'venus_sign' };
  expect(first.feed?.detail?.activation?.gateDetail.contacts).toEqual([ketuNearVenus]);
  expect(second.feed?.detail?.activation?.gateDetail.contacts).toEqual([
    { planet: 'Sun', placement: 'venus_sign' }, ketuNearVenus,
  ]);
});

it('records all 12 cusps, nodal disposition and the VB-06 and VB-07 components for staff', async () => {
  const facts = (await getVedicEngine()).computeFacts(asha);
  const chain = carRuleChain(carBrand('maruti')!, facts);
  expect(chain.filter(line => /^Cusp \d+:/.test(line))).toHaveLength(12);
  expect(chain).toContain('Dispositor: Saturn; rules 9, 10. Sits in house 12 (Aries).');
  expect(chain.some(line => line.startsWith('VB-06:') && line.includes('combust false'))).toBe(true);
  expect(carRuleChain(carBrand('hyundai')!, facts)).toContain('VB-07: Rahu, house 3, enemy_sign.');
});

it('requires all three VB-06 conditions and applies Venus’s retrograde combustion orb', async () => {
  const facts = (await getVedicEngine()).computeFacts(asha);
  const venus = facts.grahas.venus;
  const sun = facts.grahas.sun;
  const build = (v: Partial<typeof venus>, s: Partial<typeof sun>) => carActivationContext({
    ...facts, grahas: { ...facts.grahas, venus: { ...venus, ...v }, sun: { ...sun, ...s } },
  });
  const inTwelfth = { house: 12, sign: 1, longitude: 5, retrograde: false };
  expect(build(inTwelfth, { sign: 5, house: 4, longitude: 130 }).natal?.gate).toBe('steady');
  const weakSun = { sign: 7, house: 6, longitude: 181 };
  const debilitatedVenus = { house: 5, sign: 6, longitude: 158 };
  expect(build(debilitatedVenus, weakSun).natal?.gate).toBe('steady');
  const weakInSixth = { house: 6, sign: 7, longitude: 190 };
  expect(build({ ...weakInSixth, retrograde: true }, weakSun).natal?.gate).toBe('steady');
  const gentle = build({ ...weakInSixth, retrograde: false }, weakSun);
  expect(gentle.natal?.gate).toBe('gentle');
  expect(activateCar(carBrand('maruti')!, gentle, 'en').reading.activation?.band).toBe('steady');
  expect(brandCatalogue.cars.every(({ row }) => activateCar(row, gentle, 'en').reading.activation?.band !== 'supportive')).toBe(true);
});

it('keeps only the name placement and lord when birth time is unknown', async () => {
  const result = await buildBrands({ ...asha, timePrecision: 'unknown' }, 'cars', 'en', new Set(), true,
    'test', date, undefined, undefined, { brand: 'toyota' });
  expect(result.feed?.birthStar).toBeNull();
  expect(result.feed?.rows).toHaveLength(68);
  expect(result.feed?.rows.every(entry => 'house' in entry && entry.group === null && entry.house === null && entry.hit === null)).toBe(true);
  expect(result.feed?.detail).toEqual({
    name: 'Toyota', sound: 'To', alias: null, flavour: 'vb.nk.12', star: 'Uttara Phalguni', pada: 2, sign: 'Virgo', lord: 'Sun', activation: null,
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


it('locks the sounds, stars and padas of the current 68 manufacturers', () => {
  expect(brandCatalogue.cars.map(({ row }) => [row[2], row[1], resolveCarNakshatra(row)])).toMatchSnapshot();
});

it.each([
  ['kia', 'Ki', 'mrigashira', 4, null],
  ['jeep', 'Jee', 'uttara-ashadha', 4, 'Ji'],
  ['gmc', 'Jee', 'uttara-ashadha', 4, 'Ji'],
  ['land-rover', 'La', 'ashwini', 4, null],
  ['rolls-royce', 'Ro', 'swati', 3, null],
  ['vauxhall', 'Vo', 'mrigashira', 2, null],
  ['pontiac', 'Po', 'chitra', 2, null],
  ['dodge', 'Do', 'ashlesha', 4, null],
  ['dacia', 'Da', 'pushya', 4, null],
  ['datsun', 'Da', 'pushya', 4, null],
  ['buick', 'Bu', 'purva-ashadha', 1, 'Bhu'],
  ['hudson', 'Hu', 'pushya', 1, null],
  ['premier', 'Pre', 'chitra', 1, 'Pe'],
] as const)('resolves reviewer-approved %s to its Avakahada placement', (slug, sound, star, pada, alias) => {
  const row = carBrand(slug)!;
  expect(resolveCarNakshatra(row)).toEqual({ star, pada });
  expect(activateCar(row, carActivationContext(null), 'en').reading).toMatchObject({ sound, pada, alias });
});

it('uses the retroflex series for every English D opening in the manufacturer catalogue', () => {
  const rows = brandCatalogue.cars.map(({ row }) => row).filter(([name, sound]) => /^d/i.test(name) || /^d/i.test(sound));
  expect(rows.map(([, , slug]) => slug).sort()).toEqual(['dacia', 'daewoo', 'datsun', 'dc', 'dodge', 'ds']);
  for (const row of rows) {
    expect(['pushya', 'ashlesha']).toContain(resolveCarNakshatra(row)?.star);
  }
});

it('checks a natural malefic pair against the primary house lord and tests the 12th-house exception', async () => {
  const natal = (await getVedicEngine()).computeFacts(asha);
  const { grahas } = natal;
  const mars = { ...grahas.mars, sign: 7, house: 6, longitude: 183 };
  const saturn = { ...grahas.saturn, sign: 7, house: 6, longitude: 196 };
  const pair = { ...natal, grahas: { ...grahas, mars, saturn } };
  const activate = (slug: string, facts: typeof natal) =>
    activateCar(carBrand(slug)!, carActivationContext(facts), 'en').reading.activation;
  expect(activate('renault', pair)?.care).toEqual([
    { planet: 'Mars', house: 6, why: 'two_malefics' }, { planet: 'Saturn', house: 6, why: 'two_malefics' },
  ]);
  const protectedPair = { ...pair, grahas: { ...pair.grahas, venus: { ...grahas.venus, sign: 7, house: 6, longitude: 203 } } };
  expect(activate('renault', protectedPair)?.care).toEqual([]);
  const jupiter = { ...grahas.jupiter, sign: 1, house: 12, longitude: 15 };
  expect(activate('chevrolet', { ...natal, grahas: { ...grahas, jupiter } })?.band).toBe('steady');
  expect(activate('chevrolet', { ...pair, grahas: { ...pair.grahas, jupiter } })?.band).toBe('supportive');
});

it('distinguishes the activated house ruler from the star ruler and accounts for every matching planet', async () => {
  const facts = (await getVedicEngine()).computeFacts(asha);
  const context = carActivationContext(facts);
  const read = (slug: string) => activateCar(carBrand(slug)!, context, 'en').reading.activation!;
  expect(read('maruti')).toMatchObject({
    houseRuler: { planet: 'Sun', house: 9, sign: 'Capricorn', condition: 'strained' },
    lord: { planet: 'Ketu' }, related: [9],
  });
  expect(read('dodge').connections).toContainEqual({ planet: 'Rahu', via: 'Moon', rules: [3] });
  expect(read('chevrolet').connections).toContainEqual({ planet: 'Saturn', rules: [9, 10] });
  for (const { row } of brandCatalogue.cars) {
    const activation = read(row[2]!);
    expect(activation.connections!.map(p => p.planet)).toEqual(activation.planets.map(p => p.planet));
    expect(activation.related).not.toContain(activation.house);
    expect(activation.related!.length).toBe(new Set(activation.related).size);
  }
});
