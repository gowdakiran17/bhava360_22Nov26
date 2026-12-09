import previousCatalog from './baby-names-data/baby-names.v2.json';
import { expect, it, vi } from 'vitest';
import { resolveBirth } from '@bhava360/core';
import { buildBabyNames, checkBabyName } from './baby-names';
import { loadNameSuggestions } from './baby-names-data';
import { namingSounds } from './naming-sounds';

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
  expect(JSON.stringify(data)).not.toMatch(/birthNumber|"source"|"score"|partitions|weights|masterPolicy/);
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

it('validates the versioned dataset against all distinct pada sounds', () => {
  const sounds = new Set(Object.values(namingSounds()).flat());
  const entries = loadNameSuggestions();
  const keys = new Set<string>();
  for (const { name, sounds: tokens, gender, meaning } of entries) {
    const key = name.toLowerCase();
    expect(name).toMatch(/^[a-z][a-z '-]*$/i);
    expect(name).toBe(name.trim());
    expect(meaning.trim()).not.toBe('');
    expect(keys.has(key), name).toBe(false);
    keys.add(key);
    expect(['boy', 'girl', 'unisex']).toContain(gender);
    expect(tokens.length).toBeGreaterThan(0);
    expect(new Set(tokens).size).toBe(tokens.length);
    for (const token of tokens) expect(sounds.has(token), token).toBe(true);
  }

  // Some openings have sparse coverage in this release.
  const allowedShort = {
    Bhe: [1, 0], Vo: [0, 0], Vu: [0, 0],
  };
  const short = Object.fromEntries([...sounds].flatMap(sound => {
    const counts = (['boy', 'girl'] as const).map(gender => entries.filter(row =>
      row.sounds.includes(sound) && (row.gender === gender || row.gender === 'unisex'),
    ).length);
    return counts.includes(0) ? [[sound, counts]] : [];
  }));
  expect(short).toEqual(allowedShort);
});

it('retains v2 and gives each addition a meaning and origin', () => {
  const previous = new Set(previousCatalog.entries.map(row => row.name));
  const current = loadNameSuggestions();
  const added = current.filter(({ name }) => !previous.has(name));
  expect(current.filter(({ name }) => previous.has(name))).toHaveLength(previous.size);
  expect(added.length).toBeGreaterThan(0);
  expect(added.every(row => row.origin?.trim() && row.meaning.trim())).toBe(true);
  const teluguSounds = new Set(added.filter(row => row.origin === 'Telugu').flatMap(row => row.sounds));
  expect([...teluguSounds]).toEqual(expect.arrayContaining(['Ka', 'Na', 'Ra', 'Sa', 'Su', 'Va', 'Vi']));
});

it('returns suggestions for the exact sound and alternate padas without publishing sources', async () => {
  const data = await buildBabyNames(kabir, 'en', new Set(), true, 'test', null);
  expect(data.feed?.exactSound).toBe('Hi');
  expect(data.feed?.names?.filter(row => row.exact)).toEqual(expect.arrayContaining([
    expect.objectContaining({ spelling: 'Himanshu', gender: 'boy', sounds: ['Hi'] }),
    expect.objectContaining({ spelling: 'Himanshi', gender: 'girl', sounds: ['Hi'] }),
  ]));
  expect(data.feed?.names?.find(row => row.spelling === 'Komal')).toMatchObject({
    opening: 'Ko', exact: false, different: true,
  });
  expect(data.feed?.names?.some(row => 'source' in row)).toBe(false);
  for (const sound of ['Tha', 'Ho']) {
    for (const gender of ['boy', 'girl']) {
      expect(data.feed?.names?.some(row => row.sounds.includes(sound) && row.gender === gender)).toBe(true);
    }
  }
});


it('checks explicit and typed sounds and preserves the child’s master life-path number', async () => {
  const check = (name: string, pada?: number) => checkBabyName(
    kabir, new Set([sound]), true, 'production', { name, pada },
  );
  expect((await check(' HIMANSHU ', 2)).check).toMatchObject({
    sound: 'Hi', soundMatch: true, nameNumber: 3, lifePathNumber: 22, fitsNumerology: false,
  });
  expect((await check('Komal')).check).toMatchObject({ sound: 'Hi', soundMatch: false });
  expect((await check('Himanshu Kumar')).check).toMatchObject({ soundMatch: true });
  expect((await check('हिमांशु')).check).toMatchObject({ soundMatch: null, nameNumber: null });
  expect((await checkBabyName(kabir, new Set(), true, 'production', { name: 'Himanshu' })).check)
    .toMatchObject({ sound: null, nameNumber: 3, lifePathNumber: 22 });
  await expect(check('Himanshu', 5)).rejects.toMatchObject({ status: 400 });
});

it('uses the selected unknown-time pada and exposes the same fit in the catalog while the rule is draft', async () => {
  const args = [new Set([sound, dictionary]), true, 'production'] as const;
  const { check } = await checkBabyName(dev, ...args, { name: 'Satya', pada: 2 });
  expect(check).toMatchObject({
    sound: 'Sa', soundMatch: true, nameNumber: 3, lifePathNumber: 3, fitsNumerology: true,
  });
  expect(check?.reflection).toBeUndefined();
  expect((await checkBabyName(dev, ...args, { name: 'Satya' })).check)
    .toMatchObject({ sound: null, soundMatch: null, fitsNumerology: true });
  const { feed } = await buildBabyNames(dev, 'en', ...args, null);
  const fit = feed?.names?.filter(row => row.sounds.includes('Sa') && row.fitsNumerology);
  expect(fit).toEqual(expect.arrayContaining([expect.objectContaining({ spelling: 'Satya', nameNumber: 3 })]));
  expect(fit?.every(row => row.nameNumber === feed?.lifePathNumber)).toBe(true);
});
