import { expect, it, vi } from 'vitest';
import { resolveBirth } from '@bhava360/core';
import { numerology } from '@bhava360/engine-numerology';
import type { PhrasingPort } from '@bhava360/ai';
import { buildBabyNames } from './baby-names';

const birthDate = '2026-01-08';
const timeZone = 'Asia/Kolkata';
const kabir = {
  id: 'kabir',
  name: 'Kabir',
  city: 'Bengaluru',
  timeZone,
  latitude: 12.97,
  longitude: 77.59,
  birthInstantUtc: resolveBirth(birthDate, '01:20', timeZone),
  timePrecision: 'known' as const,
};
const date = new Date('2026-12-03T00:00:00Z');
const sound = 'vedic.padas.check-personal-baby-name-pada';
const dictionary = 'vedic.padas.check-personal-baby-name-dictionary-hit';
const number = 'numerology.pythagorean.check-personal-baby-name-name-root';

it('gates the table, lexicon, and numbers independently by catalogue approval', async () => {
  const phrase = vi.fn<PhrasingPort['phrase']>(async () => ({
    attribution: '✦ AI',
    text: 'This is a lucky name.',
  }));
  const build = (...keys: string[]) =>
    buildBabyNames(kabir, 'en', new Set(keys), true, 'production', null, date, {
      phrase,
    });
  const unapproved = await build(dictionary);
  expect(unapproved.feed).toMatchObject({
    star: expect.any(String),
    pada: expect.any(Number),
    sounds: null,
    names: null,
    birthNumber: null,
    copy: null,
    aiLine: null,
  });
  expect(phrase).not.toHaveBeenCalled();

  const soundsOnly = await build(sound);
  expect(soundsOnly.feed?.sounds).toHaveLength(4);
  expect(soundsOnly.feed).toMatchObject({
    names: null,
    birthNumber: null,
    aiLine: null,
  });
  expect(soundsOnly.feed?.copy).toMatch(/\bcan\b/);
  expect(phrase).toHaveBeenCalledTimes(1);

  const data = await build(sound, dictionary, number);
  expect(data.feed?.names?.length).toBeGreaterThan(0);
  const first = data.feed!.names![0];
  const soundForPada = data.feed!.sounds![first.pada - 1].toLowerCase();
  expect(first.spelling.toLowerCase().startsWith(soundForPada)).toBe(true);
  expect(first.meanings).toMatchObject({
    en: expect.any(String),
    kn: expect.any(String),
    hi: expect.any(String),
  });
  const metrics = numerology.computeFacts({
    system: 'pythagorean',
    birthDate,
    confirmedLatin: first.spelling,
  }).admin.metrics;
  expect(first.nameNumber).toBe(metrics.expression.value);
  expect(data.feed?.birthNumber).toBe(metrics['life-path'].value);
  expect(JSON.stringify(data)).not.toMatch(
    /\b(?:unlucky|lucky|score)\b|source|draft/i,
  );

  await expect(
    buildBabyNames(kabir, 'en', new Set(), true, 'production', '2026-12-03'),
  ).rejects.toMatchObject({ status: 400 });
  const unknown = await buildBabyNames(
    { ...kabir, timePrecision: 'unknown' },
    'en',
    new Set(),
    true,
    'test',
    null,
  );
  expect(unknown.feed).toMatchObject({ sounds: null, names: null });
});
