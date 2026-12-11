import v2Catalog from './baby-names-data/baby-names.v2.json';
import previousCatalog from './baby-names-data/baby-names.v3.json';
import { nameSoundReport, padaSign } from './baby-name-vedic';
import { computeNameReport, namePairing } from '@bhava360/engine-numerology';
import { expect, it, vi } from 'vitest';
import { resolveBirth } from '@bhava360/core';
import { buildBabyNames, checkBabyName } from './baby-names';
import { loadNameSuggestions } from './baby-names-data';
import { namingSoundLabels, namingSounds } from './naming-sounds';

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

it('retains v2 and keeps its later Telugu additions across common sounds', () => {
  const previous = new Set(v2Catalog.entries.map(row => row.name));
  const current = loadNameSuggestions();
  expect(current.filter(({ name }) => previous.has(name))).toHaveLength(previous.size);
  const added = current.filter(({ name }) => !previous.has(name));
  expect(added.every(row => row.origin?.trim() && row.meaning.trim())).toBe(true);
  const teluguSounds = new Set(added.filter(row => row.origin === 'Telugu').flatMap(row => row.sounds));
  expect([...teluguSounds]).toEqual(expect.arrayContaining(['Ka', 'Na', 'Ra', 'Sa', 'Su', 'Va', 'Vi']));
});

it('retains v3 and gives each addition a meaning, origin and source', () => {
  const previous = new Set(previousCatalog.entries.map(row => row.name));
  const current = loadNameSuggestions();
  const added = current.filter(({ name }) => !previous.has(name));
  expect(current.filter(({ name }) => previous.has(name))).toHaveLength(previous.size);
  expect(added.length).toBeGreaterThan(0);
  expect(added.every(row => row.origin?.trim() && row.meaning.trim() && row.source?.trim())).toBe(true);
  const counts = Object.fromEntries([...new Set(Object.values(namingSounds()).flat())].sort().map(token => [
    token, (['boy', 'girl'] as const).map(gender => current.filter(row =>
      row.sounds.includes(token) && (row.gender === gender || row.gender === 'unisex')).length),
  ]));
  expect(Object.keys(counts)).toHaveLength(94);
  expect(counts).toMatchObject({ Vo: [0, 0], Vu: [0, 0], Bhe: [1, 0], Nga: [1, 1], Yi: [1, 1] });
  expect(counts.Cha[0]).toBeGreaterThan(5);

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
  for (const name of ['हिमांशु', 'ಹಿಮಾಂಶು']) {
    expect((await check(name)).check).toMatchObject({
      checkedAs: 'Himaamshu', soundMatch: true, nameNumber: 3,
      report: { numbers: { lifePathPairing: { tone: 'steady', masterPending: true } } },
    });
  }
  await expect(check('ಹಿΩ')).rejects.toMatchObject({ status: 422, character: 'Ω' });
  expect((await checkBabyName(kabir, new Set(), true, 'production', { name: 'Himanshu' })).check)
    .toMatchObject({ sound: null, nameNumber: 3, lifePathNumber: 22 });
  await expect(check('Himanshu', 5)).rejects.toMatchObject({ status: 400 });
});

it('uses the selected unknown-time pada and exposes the same fit in the catalog without assuming a birth time', async () => {
  const args = [new Set([sound, dictionary]), true, 'production'] as const;
  const { check } = await checkBabyName(dev, ...args, { name: 'Satya', pada: 2 });
  expect(check).toMatchObject({
    sound: 'Sa', soundMatch: false, nameNumber: 3, lifePathNumber: 3, fitsNumerology: true,
  });
  expect(check?.reflection).toBeUndefined();
  expect((await checkBabyName(dev, ...args, { name: 'Satya' })).check)
    .toMatchObject({ sound: null, soundMatch: null, fitsNumerology: true });
  const { feed } = await buildBabyNames(dev, 'en', ...args, null);
  const fit = feed?.names?.filter(row => row.sounds.includes('Sa') && row.fitsNumerology);
  expect(fit).toEqual(expect.arrayContaining([expect.objectContaining({ spelling: 'Satya', nameNumber: 3 })]));
  expect(fit?.every(row => row.nameNumber === feed?.lifePathNumber)).toBe(true);
});


it('calculates both name tables, keeps masters and counts Y as a consonant', () => {
  const report = computeNameReport('Tharun', '1999-01-20');
  expect(report.expression).toMatchObject({ letters: 'THARUN', weights: [2, 8, 1, 9, 3, 5], steps: [28, 10, 1] });
  expect(report.vowels).toMatchObject({ letters: 'AU', total: 4, value: 4 });
  expect(report.consonants).toMatchObject({ letters: 'THRN', steps: [24, 6] });
  expect(report.chaldean).toEqual({ total: 23, root: 5 });
  expect(report.birthday.steps).toEqual([20, 2]);
  expect(report.components).toEqual([[1], [20, 2], [1999, 28, 10, 1]]);
  expect(computeNameReport('Y', '1999-01-20').vowels.value).toBeNull();
  expect(computeNameReport('Y', '1999-01-20').consonants.weights).toEqual([7]);
  expect(computeNameReport('A', '1999-01-20').consonants.value).toBeNull();
  expect(computeNameReport('Asha', '1999-01-20').expression.value).toBe(11);
  const steady = { tone: 'steady', masterPending: true, childRoot: null, nameRoot: null };
  for (const number of [11, 22, 33]) {
    expect(namePairing(number, 4)).toMatchObject(steady);
    expect(namePairing(4, number)).toMatchObject(steady);
    expect(namePairing(number, number)).toMatchObject(steady);
  }
});

it('combines both directions of each editorial ruler pair', () => {
  const labels = { supportive: 'S', steady: 'T', care: 'C' };
  const matrix = Array.from({ length: 9 }, (_, child) =>
    Array.from({ length: 9 }, (_, name) => labels[namePairing(child + 1, name + 1).tone]).join(''));
  expect(matrix).toEqual([
    'SSSCSCCCS', 'SSSCTCCCS', 'SSSTCCSTS', 'CCTSSSTST', 'STCSSSTSC',
    'CCCSSSTST', 'CCSTTTSTS', 'CCTSSSTSC', 'SSSTCTSCS',
  ]);
});

it('uses pada-level signs and treats unconfirmed ambiguous Roman initials as sound-alike', async () => {
  const split = [[3, [1,2,2,2]], [5, [2,2,3,3]], [7, [3,3,3,4]], [12, [5,6,6,6]],
    [14, [6,6,7,7]], [16, [7,7,7,8]], [21, [9,10,10,10]], [23, [10,10,11,11]], [25, [11,11,11,12]]] as const;
  for (const [star, signs] of split) expect([1,2,3,4].map(pada => padaSign(star, pada))).toEqual(signs);
  const hasta = { id: 'vedic.nakshatras.hasta', name: 'Hasta', number: 13, lord: 'moon' };
  const star = (moonSign: number, childPada: number, sounds: string[], alike = false) =>
    nameSoundReport(namingSounds(), hasta, moonSign, childPada, sounds, alike, 'en');
  expect(star(6, 4, ['Tha'], true)).toMatchObject({ match: null, sameStar: true, sameMoonSign: true, soundAlike: true });
  expect(star(6, 3, ['Tha'])).toMatchObject({ match: 'star', namePada: { pada: 4 } });
  const different = { id: 'vedic.nakshatras.revati', name: 'Revati', number: 27, lord: 'mercury' };
  expect(nameSoundReport(namingSounds(), different, 12, 1, ['Tha'], false, 'en'))
    .toMatchObject({ match: 'sign', sameStar: false, sameMoonSign: true, namePada: { pada: 2 } });
  const checked = await checkBabyName(kabir, new Set([sound]), true, 'test', { name: 'Tharun' });
  expect(checked.check?.report.vedic).toMatchObject({ soundAlike: true, timing: { nearBoundary: true } });
  expect(checked.check?.report.spellings.map(row => row.spelling)).toEqual(['Tarun']);
  const plainT = await checkBabyName(kabir, new Set([sound]), true, 'test', { name: 'Tarun' });
  expect(plainT.check?.report.vedic).toMatchObject({ soundAlike: true });
  expect(plainT.check?.report.spellings.map(row => row.spelling)).toEqual(['Tharun']);
  for (const name of ['सत्य', 'ಸತ್ಯ']) {
    const script = await checkBabyName(dev, new Set([sound]), true, 'test', { name, pada: 2 });
    expect(script.check).toMatchObject({
      checkedAs: 'Satya', nameNumber: 3, soundMatch: true, report: { vedic: { soundAlike: false } },
    });
  }
});

it('has native-review display forms for every Roman sound without changing the match tokens', () => {
  const table = namingSounds();
  const tokens = [...new Set(Object.values(table).flat())].sort();
  for (const [locale, script, hasta, shatabhisha] of [
    ['kn', /\p{Script=Kannada}/u, ['ಪೂ', 'ಷ', 'ಣ', 'ಠ'], ['ಗೋ', 'ಸಾ', 'ಸೀ', 'ಸೂ']],
    ['hi', /\p{Script=Devanagari}/u, ['पू', 'ष', 'ण', 'ठ'], ['गो', 'सा', 'सी', 'सू']],
  ] as const) {
    const labels = namingSoundLabels(locale);
    expect(Object.keys(labels).sort()).toEqual(tokens);
    expect(Object.values(labels).every(label => script.test(label))).toBe(true);
    expect(table.hasta.map(token => labels[token])).toEqual(hasta);
    expect(table.shatabhisha.map(token => labels[token])).toEqual(shatabhisha);
  }
});
