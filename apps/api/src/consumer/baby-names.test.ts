import { expect, it, vi } from 'vitest';
import { resolveBirth } from '@bhava360/core';
import { buildBabyNames } from './baby-names';

const timeZone = 'Asia/Kolkata';
const kabir = {
  id: 'kabir', name: 'Kabir', city: 'Mumbai', timeZone,
  latitude: 19.076, longitude: 72.8777,
  birthInstantUtc: resolveBirth('1978-06-09', '07:15', timeZone),
  timePrecision: 'known' as const,
};
const dev = {
  ...kabir, id: 'dev', name: 'Dev', city: 'Chennai',
  latitude: 13.0827, longitude: 80.2707,
  birthInstantUtc: resolveBirth('1995-01-05', '12:00', timeZone),
  timePrecision: 'unknown' as const,
};
const sound = 'vedic.padas.check-personal-baby-name-pada';
const dictionary = 'vedic.padas.check-personal-baby-name-dictionary-hit';

it('gates sounds and meanings independently and never sends names to AI', async () => {
  const phrase = vi.fn();
  const build = (...keys: string[]) =>
    buildBabyNames(kabir, 'en', new Set(keys), true, 'production', null, undefined, { phrase });
  expect((await build()).feed).toMatchObject({ sounds: null, exactSound: null, names: null });
  expect((await build(sound)).feed).toMatchObject({ sounds: expect.any(Array), names: null });
  const data = await build(sound, dictionary);
  expect(data.feed?.exactSound).toBe(data.feed?.sounds?.[(data.feed?.pada ?? 1) - 1]);
  const matching = data.feed?.names?.find(row => row.opening);
  expect(matching?.meanings).toMatchObject({ en: expect.any(String), kn: expect.any(String), hi: expect.any(String) });
  expect(JSON.stringify(data)).not.toMatch(/birthNumber|nameNumber|"source"|"score"/);
  expect(phrase).not.toHaveBeenCalled();
});

it('shows Dev the Moon-star sounds without claiming an exact pada', async () => {
  const data = await buildBabyNames(dev, 'kn', new Set(), true, 'test', null);
  expect(data.feed?.sounds).toHaveLength(4);
  expect(data.feed?.star).toMatch(/\p{Script=Kannada}/u);
  expect(data.feed).toMatchObject({ exactSound: null, pada: null });
});

it('calculates due-date sounds and validates dates', async () => {
  const due = (date: string) => buildBabyNames(kabir, 'hi', new Set(), true, 'test', null, undefined, undefined, date);
  const [first, later] = await Promise.all([due('2027-04-07'), due('2027-04-14')]);
  expect(first.feed?.dueStars.length).toBeGreaterThan(0);
  expect(first.feed?.dueStars[0]).toMatchObject({ star: expect.stringMatching(/\p{Script=Devanagari}/u), sounds: expect.any(Array) });
  expect(first.feed?.dueStars).not.toEqual(later.feed?.dueStars);
  await expect(due('2027-02-30')).rejects.toMatchObject({ status: 400 });
});
