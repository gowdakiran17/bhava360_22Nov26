import { expect, it } from 'vitest';
import { firstLookData, type LookChart, type LookDasha, type LookProfile } from './first-look-data';

const profile: LookProfile = {
  id: 'synthetic-asha', display_name: 'Asha', time_precision: 'known',
  local_date: '1999-01-20', local_time: '14:00:00', iana_zone: 'Asia/Kolkata',
  birth_city: { en: 'Bengaluru', kn: 'ಬೆಂಗಳೂರು', hi: 'बेंगलुरु' },
};
const chart: LookChart = { profileId: profile.id, chart: {
  lagna: { sign: { name: 'Taurus' } },
  placements: [{ key: 'Moon', nakshatra: 'Shatabhisha' }],
  identity: { rising: null, moon: null },
} };
const dasha: LookDasha = { profileId: profile.id, feed: {
  main: { lord: 'Jupiter', end: '2030-01-28T00:00:00Z' },
  overview: { text: null },
} };

it('formats the active profile’s consumer facts', () => {
  expect(firstLookData('en', profile, chart, dasha)).toMatchObject({
    birth: expect.stringMatching(/^Asha · 20 Jan 1999 · 2:00\sPM · Bengaluru$/),
    rising: 'Taurus', star: 'Shatabhisha', period: 'Jupiter period · to Jan 2030',
  });
});

it('omits the rising sign if birth time is unknown and ignores stale feeds', () => {
  expect(firstLookData('en', { ...profile, time_precision: 'unknown' }, chart, dasha)).toMatchObject({
    birth: 'Asha · 20 Jan 1999 · Bengaluru', rising: null, star: 'Shatabhisha', unknownTime: true,
  });
  expect(firstLookData('en', { ...profile, id: 'synthetic-ravi' }, chart, dasha)).toMatchObject({
    rising: null, star: null, period: null,
  });
});
