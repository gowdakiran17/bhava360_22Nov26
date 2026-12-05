import { resolveBirth } from '@bhava360/core';
import { expect, it } from 'vitest';
import { buildPlanner, buildPlannerDates } from './planner';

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
const ravi = {
  ...asha,
  id: 'ravi',
  name: 'Ravi',
  city: 'Mysuru',
  latitude: 12.2958,
  longitude: 76.6394,
  birthInstantUtc: resolveBirth('1985-08-03', '14:10', timeZone),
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

it('projects localized planner and activity windows', async () => {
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
  expect(response.feed?.limbs[2].name).toMatch(/\p{Script=Devanagari}/u);
  expect(response.feed).not.toHaveProperty('dates');

  const args = ['hi', approved, true, 'test', date] as const;
  const picks = await buildPlannerDates(asha, 'plannerVehicle', null, ...args);
  expect(picks.next).toBe('2026-12-06');
  expect(picks.picks.length).toBeGreaterThan(0);
  expect(picks.picks.every(pick => pick.date >= date && pick.date < picks.next!)).toBe(true);
  expect(picks.picks[0]?.windows[0]?.start).toMatch(/\+05:30$/);
  await expect(buildPlannerDates(asha, 'plannerHealth', null, ...args))
    .rejects.toMatchObject({ status: 400 });
}, 30000);

it.each(['plannerVehicle', 'plannerWork', 'plannerTravel', 'plannerProperty', 'plannerCeremony'])(
  'returns real %s picks for Asha and Ravi only with approved rules or in test',
  async activity => {
    const now = new Date('2026-12-03T00:00:00Z');
    const byProfile = await Promise.all([asha, ravi].map(async profile => {
      const test = await buildPlannerDates(profile, activity, null, 'en', new Set(), true, 'test', date);
      expect(test.profileId).toBe(profile.id);
      expect(test.picks.length).toBeGreaterThan(0);
      for (const pick of test.picks) {
        expect(pick.date).toMatch(/^2026-12-0[345]$/);
        expect(pick.text).toMatch(/may|can/);
        expect(pick.windows.every(range => Date.parse(range.start) < Date.parse(range.end))).toBe(true);
      }
      await expect(buildPlannerDates(profile, activity, null, 'en', new Set(), true, 'production', null, now))
        .resolves.toMatchObject({ picks: [], next: null });
      return test.picks;
    }));
    expect(byProfile[0]).not.toEqual(byProfile[1]);
  },
  30000,
);
