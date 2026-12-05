import { resolveBirth } from '@bhava360/core';
import { expect, it, vi } from 'vitest';
import { compatibilityPeople } from '../../../../tests/compatibility/fixtures';
import { buildCompatibility, matchingReadingIds } from './compatibility';

const [asha, ravi, meera] = compatibilityPeople.map(({ date, time, ...person }) => {
  const timeZone = 'Asia/Kolkata';
  return { ...person, id: person.name, timeZone, timePrecision: 'known' as const,
    birthInstantUtc: resolveBirth(date, time, timeZone) };
});
const pin = '2027-01-08';
const approved = new Set(matchingReadingIds);
const modules = { western: true, numerology: true };

it.each(['en', 'kn', 'hi'] as const)('projects different qualitative readings in %s', async (locale) => {
  const build = (a: typeof asha, b: typeof asha) =>
    buildCompatibility(asha, [a, b], locale, new Set(), true, 'test', pin, undefined, undefined, modules);
  const first = await build(asha, ravi);
  const second = await build(asha, meera);
  const changedFirst = await build(meera, ravi);
  expect(first).toMatchObject({ profileId: asha.id, localDate: pin, partners: [{ id: asha.id }, { id: ravi.id }] });
  expect(first.feed?.checks.map(check => check.tone)).not.toEqual(second.feed?.checks.map(check => check.tone));
  expect(first.feed?.checks.map(check => check.tone)).not.toEqual(changedFirst.feed?.checks.map(check => check.tone));
  expect(first.feed?.western).not.toEqual(changedFirst.feed?.western);
  for (const data of [first, second, changedFirst]) {
    expect(data.feed?.band).toBeTruthy();
    expect(data.feed?.checks).toHaveLength(8);
    expect(data.feed?.checks.every(item => item.band && item.sentence)).toBe(true);
    expect(data.feed?.additional?.sentence).toBeTruthy();
    expect(data.feed?.western).toHaveLength(3);
    expect(data.feed?.numerology?.band).toBeTruthy();
    expect(data.feed?.ideas.length).toBeGreaterThan(0);
    expect(data.feed?.ideas.length).toBeLessThanOrEqual(4);
    expect(data.feed?.aiLine).toBeNull();
    expect(JSON.stringify(data.feed)).not.toMatch(/"(?:admin|factors|total|latitude|longitude|mars|gana|ruleId)"|\p{Nd}|%|coming soon/iu);
  }
});

it.each([0, 1])('withholds timed cards when partner %i has no recorded birth time', async index => {
  const pair = [asha, ravi].map((person, position) =>
    index === position ? { ...person, timePrecision: 'unknown' as const } : person);
  const result = await buildCompatibility(asha, [pair[0], pair[1]], 'en', approved, true, 'test', pin,
    undefined, undefined, modules);
  expect(result.feed).toMatchObject({ checks: [], additional: null, western: [expect.any(Object), null, expect.any(Object)] });
  expect(result.feed?.numerology).toBeTruthy();
});

it('respects the feature flag, approves copy only in the test environment or via the catalogue, and rejects other date pins', async () => {
  const pair = [asha, ravi] as const;
  const now = new Date('2027-01-07T19:15:00Z');
  const disabled = await buildCompatibility(asha, pair, 'en', approved, false, 'development', null, now);
  expect(disabled).toMatchObject({ feed: null, localDate: pin });
  const draft = await buildCompatibility(asha, pair, 'en', new Set(matchingReadingIds.slice(1)), true, 'development', null, now);
  expect(draft.feed).toBeNull();
  const basic = await buildCompatibility(asha, pair, 'en', approved, true, 'development', null, now);
  expect(basic.feed).toMatchObject({ band: expect.any(String), western: null, numerology: null });
  await expect(buildCompatibility(asha, pair, 'en', approved, true, 'production', pin)).rejects.toMatchObject({ status: 400 });
  await expect(buildCompatibility(asha, pair, 'en', approved, true, 'test', '2027-02-30')).rejects.toMatchObject({ status: 400 });
});

it('sends only approved public prose to an available phrasing port', async () => {
  const phrase = vi.fn(async (request: string) => ({
    text: (JSON.parse(request) as { sentences: string[] }).sentences.join(' '),
    attribution: '✦ AI' as const,
  }));
  const pair = [asha, ravi] as const;
  await buildCompatibility(asha, pair, 'en', new Set(), true, 'development', null, undefined, { phrase });
  expect(phrase).not.toHaveBeenCalled();
  const phrased = await buildCompatibility(asha, pair, 'en', approved, true, 'development', null, undefined, { phrase });
  expect(phrase).toHaveBeenCalledTimes(1);
  expect(phrase.mock.calls[0][0]).not.toMatch(/Asha|Ravi|Mars|Gana|\d/);
  expect(phrased.feed?.aiLine).toBeTruthy();
  expect(phrased.feed?.aiLine).toBe(phrased.feed?.overview);
});

it('drops unsafe AI wording from the overview and ideas', async () => {
  const phrase = vi.fn(async () => ({ text: 'Mars may give a score of 12%.', attribution: '✦ AI' as const }));
  const result = await buildCompatibility(asha, [asha, ravi], 'en', approved, true, 'test', pin, undefined, { phrase });
  expect(result.feed?.aiLine).toBeNull();
  expect(result.feed?.ideas.every(idea => !idea.ai)).toBe(true);
});

it('compares life-path roots without exposing numeric data', async () => {
  const kabir = {
    id: 'Kabir', name: 'Kabir', city: 'Mumbai', latitude: 19.08, longitude: 72.88,
    timeZone: 'Asia/Kolkata', timePrecision: 'known' as const,
    birthInstantUtc: resolveBirth('1978-06-09', '07:15', 'Asia/Kolkata'),
  };
  const build = (partner: Parameters<typeof buildCompatibility>[1][number]) =>
    buildCompatibility(asha, [asha, partner], 'en', approved, false, 'test', pin, undefined, undefined, modules);
  expect((await build(ravi)).feed?.numerology).toEqual({ tone: 'good', band: 'Steady' });
  expect((await build(kabir)).feed?.numerology).toEqual({ tone: 'natural', band: 'Supportive' });
});
