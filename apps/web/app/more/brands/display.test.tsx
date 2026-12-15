import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { BrandsDTO } from '../../../../api/src/consumer/brands';
import { brandCategories, brandCatalogue } from '../../../../api/src/consumer/brands-data';
import { deviceKey, saveBootstrap, saveConsumer, savedConsumer } from '../../../lib/consumer-device';
import { Brands } from './brands';
import { liveDisplay } from './display';

beforeEach(() => {
  const storage = new Map<string, string>();
  vi.stubGlobal('document', { documentElement: { dataset: { consumerScope: 'asha-test' } } });
  vi.stubGlobal('location', { pathname: '/more/brands' });
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
  saveBootstrap('session', {
    active_profile_id: 'asha', locale: 'en', expires: new Date(Date.now() + 60_000).toISOString(),
  });
  saveBootstrap('profiles', [{ id: 'asha', iana_zone: 'Asia/Kolkata' }]);
});

afterEach(() => vi.unstubAllGlobals());

it.each(brandCategories.filter(category => category !== 'cars'))('renders cached %s without the birth instant', category => {
  const data = {
    profileId: 'asha', name: 'Asha', city: 'Bengaluru', timeZone: 'Asia/Kolkata',
    instantUtc: '2026-12-03T06:30:00Z', localDate: '2026-12-03', category,
    feed: {
      birthStar: 'Shatabhisha', rising: null, moon: undefined,
      birthInstantUtc: '1999-01-20T08:30:00Z', timePrecision: 'known',
      rows: brandCatalogue[category].map(({ row }) => ({ row, group: null })),
      intro: null, aiLine: null, counts: { cars: 19, mobiles: 15 }, detail: null,
    },
  } satisfies BrandsDTO;
  const endpoint = 'view:brands:' + category + ':';
  const key = deviceKey(endpoint, 'en')!;
  saveConsumer(key, { state: 'ready', data });

  const cached = savedConsumer<{ state: 'ready'; data: BrandsDTO }>(endpoint, 'en')!;
  expect(cached.data.feed).not.toHaveProperty('birthInstantUtc');
  const display = liveDisplay(cached.data, 'en');
  expect(display?.person.localBirth).toBeUndefined();
  const markup = renderToStaticMarkup(<Brands locale="en" screen={category} state={cached.state} data={display} />);
  expect(markup).toContain('For Asha');
  expect(markup).toContain('Shatabhisha');
  expect(markup).toContain('title="Bengaluru"');

  const invalid = { ...data, feed: { ...data.feed, birthInstantUtc: 'invalid' } };
  expect(liveDisplay(invalid, 'en')?.person.localBirth).toBeUndefined();
  expect(liveDisplay(data, 'en')?.person.localBirth).toContain('1999');
});

it('renders cached manufacturer bands without profile birth data', () => {
  const data: BrandsDTO = {
    profileId: 'asha', name: 'Asha', city: 'Bengaluru', timeZone: 'Asia/Kolkata',
    instantUtc: '2026-12-03T06:30:00Z', localDate: '2026-12-03', category: 'cars',
    feed: {
      comfort: null,
      birthStar: null, rising: null, moon: null, birthInstantUtc: undefined, timePrecision: 'known',
      rows: [{ row: ['Toyota', 'To', 'toyota'], group: 'supportive', placement: { star: 'Uttara Phalguni', pada: 1, sign: 'Leo', house: 5 }, star: 'Uttara Phalguni', house: 5, hit: 'cusp' }],
      intro: null, aiLine: null, counts: { cars: 68, mobiles: 15 }, detail: null,
    },
  };
  const endpoint = 'view:car-brands-v2:cars:';
  saveConsumer(deviceKey(endpoint, 'en')!, { state: 'ready', data });
  const cached = savedConsumer<{ state: 'ready'; data: BrandsDTO }>(endpoint, 'en')!;
  const display = liveDisplay(cached.data, 'en');
  const markup = renderToStaticMarkup(<Brands locale="en" screen="cars" state={cached.state}
    data={display} carV3={display?.carV3} />);
  expect(markup).toContain('Supportive for you');
  expect(markup).toContain('/more/brands/toyota');
  expect(markup).not.toContain('birthInstantUtc');
});
