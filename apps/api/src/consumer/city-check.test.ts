import { expect, it, vi } from 'vitest';
import { buildCityCheck } from './city-check';

vi.mock('./runtime', () => ({
  getSwissEphemeris: async () => ({
    ascendant: () => 37.58,
    lahiriAyanamsa: () => 24,
    longitude: () => ({ longitude: 37.58, speed: 1 }),
  }),
}));

const profile = {
  id: 'asha', name: 'Asha', birthInstantUtc: '1999-01-20T08:30:00.000Z',
  latitude: 12.9716, longitude: 77.5946, timeZone: 'Asia/Kolkata', timePrecision: 'known',
} as const;
const destination = {
  id: 'mumbai', city: 'Mumbai', latitude: 19.076, longitude: 72.8777, timeZone: 'Asia/Kolkata',
};

it('returns a consumer-safe same-sign projection for synthetic input', async () => {
  expect(await buildCityCheck(profile, destination, 'en', new Set(), true)).toEqual({
    profileId: 'asha',
    feed: { city: 'Mumbai', name: 'Asha', withholdBirthTime: false, sameSign: 'Taurus', reading: [] },
  });
});

it('withholds rising sign for an unknown birth time', async () => {
  expect(await buildCityCheck({ ...profile, id: 'dev', name: 'Dev', birthInstantUtc: '1995-01-05T06:30:00Z',
    latitude: 13.0827, longitude: 80.2707, timePrecision: 'unknown' }, destination, 'en', new Set(), true))
    .toEqual({ profileId: 'dev', feed: { city: 'Mumbai', name: 'Dev', withholdBirthTime: true, reading: [] } });
});
