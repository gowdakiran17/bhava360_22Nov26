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

it('loads other months and date details independently with the same day quality as Home and Dates', async () => {
  const auditDate = '2026-12-06';
  const next = '2026-12-07';
  const args = ['en', new Set<string>(), true, 'test', auditDate] as const;
  const { buildHome } = await import('./home');
  const { buildDates } = await import('./dates');
  const { buildPanchang } = await import('./panchang');
  const [planner, month, future, past, home, dates, panchang] = await Promise.all([
    buildPlanner(asha, ...args),
    buildPlanner(asha, ...args, undefined, undefined, { month: '2027-01' }),
    buildPlanner(asha, ...args, undefined, undefined, { day: '2026-12-31' }),
    buildPlanner(asha, ...args, undefined, undefined, { day: '2026-12-01' }),
    buildHome(asha, 'today', ...args),
    buildDates(asha, { activity: 'griha-pravesha', from: next, to: next }, ...args),
    buildPanchang(asha, ...args, undefined, undefined, false, '2026-12-31'),
  ]);
  expect(month.feed?.days.map(day => day.date)).toHaveLength(31);
  expect(month.feed?.days[0]?.date).toBe('2027-01-01');
  expect(future).toMatchObject({ localDate: '2026-12-31', todayDate: auditDate });
  expect(future.feed?.times.avoid.length).toBeGreaterThan(0);
  expect(future.feed?.times.abhijit).toBeTruthy();
  expect(future.feed?.limbs).toHaveLength(3);
  expect(future.feed?.limbs[0]?.end).toBe(panchang.feed?.tithi.endUtc);
  expect(past).toMatchObject({ localDate: '2026-12-01', todayDate: auditDate });
  expect(past.feed?.limbs).toHaveLength(3);
  const tone = planner.feed?.days.find(day => day.date === next)?.tone;
  expect(tone).toBe('Supportive');
  expect(home.feed?.ahead.find(day => day.date === next)?.tone).toBe(tone);
  expect(dates.feed).toMatchObject({ dayTones: { [next]: tone } });
}, 30000);
