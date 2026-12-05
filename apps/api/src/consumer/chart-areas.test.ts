import { resolveBirth } from '@bhava360/core';
import { expect, it } from 'vitest';
import { buildChartAreas } from './chart-areas';

const timeZone = 'Asia/Kolkata';
const asha = {
  id: 'asha', name: 'Asha', city: 'Bengaluru', timeZone,
  latitude: 12.9716, longitude: 77.5946,
  birthInstantUtc: resolveBirth('1999-01-20', '14:00', timeZone),
  timePrecision: 'known' as const,
};
const ravi = {
  ...asha, id: 'ravi', name: 'Ravi', city: 'Mysuru',
  latitude: 12.2958, longitude: 76.6394,
  birthInstantUtc: resolveBirth('1985-08-03', '14:10', timeZone),
};

it('returns distinct profile readings and reuses the civil day projection', async () => {
  async function load(profile: typeof asha) {
    return buildChartAreas(profile, 'en', new Set(), true, 'test', '2026-12-03');
  }
  const a = await load(asha);
  const b = await load(ravi);
  expect(a.feed?.areas.find(row => row.area === 'career')?.month.support)
    .not.toEqual(b.feed?.areas.find(row => row.area === 'career')?.month.support);
  expect(a.feed?.changes).not.toEqual(b.feed?.changes);
  expect(a.feed?.western).toBeNull();
  expect(a.feed?.numerology).toBeNull();
  expect((await load(asha)).feed).toEqual(a.feed);
  expect(JSON.stringify(a.feed)).not.toMatch(/"ruleId"|"evidence"|"score"|[%✦]/);
});
