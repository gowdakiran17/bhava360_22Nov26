import { expect, it } from 'vitest';
import { buildHome } from './home';
import { profiles } from '../../../../tests/period/fixtures';
import { calendarDate } from '@bhava360/core';
const profile = (index: number) => ({
  ...profiles[index],
  id: profiles[index].name,
  city: ['Bengaluru', 'Mysuru', 'Delhi', 'Mumbai', 'Chennai'][index],
  timePrecision: index === 4 ? ('unknown' as const) : ('known' as const),
});
const home = (index: number, period: 'today' | 'week' | 'month') =>
  buildHome(
    profile(index),
    period,
    'en',
    new Set(),
    true,
    'test',
    '2027-01-08',
  );
it('returns personal, allowlisted projections for all periods and birth-time precision', async () => {
  const a = await home(0, 'today'),
    r = await home(1, 'today'),
    dev = await home(4, 'today');
  expect([a.feed?.headline, a.feed?.times, a.feed?.panchang]).not.toEqual([
    r.feed?.headline,
    r.feed?.times,
    r.feed?.panchang,
  ]);
  expect(dev.feed?.addBirthTime).toBeTruthy();
  expect(a.feed?.addBirthTime).toBeUndefined();
  const antar = a.feed?.life?.periods.find((p) => p.level === 'antar');
  expect(Date.parse(antar!.start!)).toBeLessThan(Date.parse(a.instantUtc));
  expect(Date.parse(antar!.end!)).toBeGreaterThan(Date.parse(a.instantUtc));
  const midnight = await buildHome(
    profile(0),
    'today',
    'en',
    new Set(),
    false,
    'development',
    null,
    new Date('2027-01-07T19:15:00Z'),
  );
  expect(midnight.localDate).toBe('2027-01-08');
  const week = await home(0, 'week'),
    month = await home(0, 'month');
  expect(week.feed?.strip).toHaveLength(7);
  expect(week.feed?.strip[0].date).toBe(week.start);
  expect(month.start).toBe('2027-01-01');
  for (const dto of [a, r, dev, week, month]) {
    expect(dto.feed?.areas.map((a) => a.area).sort()).toEqual([
      'career',
      'love-marriage',
      'money',
    ]);
    expect(dto.feed?.panchang.tithi.name).toBeTruthy();
    expect(
      calendarDate({ instantUtc: dto.instantUtc, timeZone: dto.timeZone }),
    ).toBe(dto.localDate);
    expect(JSON.stringify(dto)).not.toMatch(
      /"(?:admin|evidence|ruleIds?|score|convention|why|activityWord|halfCards|detailBody)"|vedic\.(?:transits|yogas|dashas)|2026-12-03|9:40 AM|\b(?:doom|curse|danger)\b/i,
    );
  }
  await expect(
    buildHome(
      profile(0),
      'today',
      'en',
      new Set(),
      true,
      'production',
      '2027-01-08',
    ),
  ).rejects.toMatchObject({ status: 400 });
  const noApprovals = await buildHome(
    profile(0),
    'today',
    'en',
    new Set(),
    true,
    'development',
    null,
    new Date(a.instantUtc),
  );
  expect(noApprovals.feed?.areas.every((row) => row.text === null)).toBe(true);
  expect(noApprovals.feed?.life?.user_text).toEqual([]);
}, 120000);
