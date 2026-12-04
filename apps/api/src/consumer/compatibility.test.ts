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

it.each(['en', 'kn', 'hi'] as const)('projects different qualitative readings in %s', async (locale) => {
  const first = await buildCompatibility(asha, [asha, ravi], locale, new Set(), true, 'test', pin);
  const second = await buildCompatibility(asha, [asha, meera], locale, new Set(), true, 'test', pin);
  expect(first).toMatchObject({ profileId: asha.id, localDate: pin, partners: [{ id: asha.id }, { id: ravi.id }] });
  expect(first.feed?.band).toBeTruthy();
  expect(second.feed?.band).toBeTruthy();
  expect(first.feed?.idea).toBeTruthy();
  expect(second.feed?.idea).toBeTruthy();
  expect(first.feed?.idea).not.toBe(second.feed?.idea);
  for (const data of [first, second]) {
    expect(Object.keys(data.feed!).sort()).toEqual(['aiLine', 'band', 'idea', 'overview', 'tone']);
    expect(data.feed?.aiLine).toBeNull();
    expect(JSON.stringify(data)).not.toMatch(/"(?:admin|factors|total|score|latitude|longitude|mars|gana|ruleId)"|\p{Nd}+\s*\/\s*\p{Nd}+|\p{Nd}\s*%|best months/iu);
  }
});

it('respects the feature flag, approves copy only in the test environment or via the catalogue, and rejects other date pins', async () => {
  const pair = [asha, ravi] as const;
  const now = new Date('2027-01-07T19:15:00Z');
  const disabled = await buildCompatibility(asha, pair, 'en', approved, false, 'development', null, now);
  expect(disabled).toMatchObject({ feed: null, localDate: pin });
  const draft = await buildCompatibility(asha, pair, 'en', new Set(matchingReadingIds.slice(1)), true, 'development', null, now);
  expect(draft.feed).toBeNull();
  expect((await buildCompatibility(asha, pair, 'en', approved, true, 'development', null, now)).feed?.band).toBeTruthy();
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
