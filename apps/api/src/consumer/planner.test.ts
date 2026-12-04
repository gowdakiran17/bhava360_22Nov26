import { resolveBirth } from '@bhava360/core';
import { expect, it } from 'vitest';
import { buildPlanner } from './planner';

const timeZone = 'Asia/Kolkata';
const asha = {
  id: 'asha',
  name: 'Asha',
  city: 'Bengaluru',
  latitude: 12.9716,
  longitude: 77.5946,
  timeZone,
  birthInstantUtc: resolveBirth('1999-01-20', '14:00', timeZone),
  timePrecision: 'known' as const,
};
const date = '2026-12-03';

it('uses only the current civil date outside test and skips computation if disabled', async () => {
  const now = new Date('2026-12-03T21:00:00Z');
  await expect(
    buildPlanner(asha, 'en', new Set(), false, 'production', date, now),
  ).rejects.toMatchObject({ status: 400 });
  await expect(
    buildPlanner(asha, 'en', new Set(), false, 'production', null, now),
  ).resolves.toMatchObject({ localDate: '2026-12-04', feed: null });
});

it('projects approved localized activity windows and keeps unapproved activities empty', async () => {
  const approved = new Set([
    'vedic.muhurta.vehicle-purchase',
    'vedic.muhurta.window-supportive',
    'vedic.muhurta.window-steady',
  ]);
  const response = await buildPlanner(
    asha,
    'hi',
    approved,
    true,
    'test',
    date,
  );
  expect(response.feed?.dates.plannerVehicle?.length).toBeGreaterThan(0);
  expect(response.feed?.limbs[2].name).toMatch(/\p{Script=Devanagari}/u);
  expect(response.feed?.dates.plannerTravel).toEqual([]);
  expect(response.feed?.dates).not.toHaveProperty('plannerHealth');
  expect(
    response.feed?.dates.plannerVehicle?.[0]?.windows[0]?.start,
  ).toMatch(/\+05:30$/);
}, 30000);
