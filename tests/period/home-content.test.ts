import { describe, expect, it } from 'vitest';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createVedicNatalReadingEngine,
  createVedicDashaWindowEngine,
} from '../../packages/engine-vedic/src';
import { phrase } from '../../packages/interpretation/src';
import { profiles, tierCAsha } from './fixtures';

it('matches the stable placements, sign lords, birth star and active chapter for each fixture', async () => {
  const port = await createSwissEphemeris(),
    matcher = createVedicNatalReadingEngine(port),
    dashas = createVedicDashaWindowEngine(port);
  const expected = [
    ['sun-house-1', 'lord-1-in-house-12', 'mrigashira', 'money'],
    ['sun-house-9', 'lord-1-in-house-9', 'shatabhisha', 'money'],
    ['sun-house-5', 'lord-1-in-house-5', 'purva-bhadrapada', 'business'],
    ['sun-house-12', 'lord-1-in-house-12', 'punarvasu', 'children'],
  ];
  for (const [i, profile] of profiles.entries()) {
    const { periods } = dashas.computeFacts(
      {
        ...profile,
        viewerTimeZone: profile.timeZone,
        windowStartUtc: '2027-01-08T06:30:00Z',
        windowEndUtc: '2027-01-08T06:30:00.001Z',
      },
      undefined,
      false,
    );
    const found = matcher.computeFacts(profile, periods);
    if (i === 4) {
      expect(found).toEqual([]);
      continue;
    }
    const [placement, lord, star, chapter] = expected[i];
    expect(found.map((x) => x.ruleId)).toEqual(
      expect.arrayContaining([
        'vedic.planets-in-houses.' + placement,
        'vedic.house-lords.' + lord,
        'vedic.nakshatras.' + star,
        'vedic.dashas-vimshottari.' + chapter + '-house-lord',
      ]),
    );
    if (i === 0)
      expect(found).toContainEqual(
        expect.objectContaining({
          ruleId: 'vedic.dashas-vimshottari.money-house-lord',
          evidence: expect.arrayContaining(['maha', 'jupiter']),
        }),
      );
  }
  expect(
    matcher.computeFacts(tierCAsha, []).every((m) => m.factor === 'birth-star'),
  ).toBe(true);
});

describe('optional Home phrasing', () => {
  const lines = ['A conversation may help.', 'You can review shared plans.'];
  const fixture = (text: string) => ({
    phrase: async () => ({ text, attribution: '✦ AI' as const }),
  });
  it('allows a grounded reordering and soft modal, attributing only the successful result', async () => {
    const text = 'You may review shared plans. A conversation may help.';
    expect((await phrase(lines, 'en', fixture(text))).aiLine).toBe(text);
    expect(await phrase(lines, 'en')).toEqual({
      text: lines.join(' '),
      aiLine: null,
    });
  });
  it.each([
    'Mars may help.',
    'You may wait until Friday.',
    'You may try 3 options.',
    'You may face danger.',
    'Your score may improve.',
    'You must review shared plans.',
    'आप बात कर सकते हैं।',
  ])('rejects an unsupported rewrite: %s', async (addition) => {
    expect(
      await phrase(lines, 'en', fixture(lines.join(' ') + ' ' + addition)),
    ).toEqual({ text: lines.join(' '), aiLine: null });
  });
  it('recovers when the fixture port fails', async () => {
    expect(
      (
        await phrase(lines, 'en', {
          phrase: async () => {
            throw Error('offline');
          },
        })
      ).aiLine,
    ).toBeNull();
  });
});

it('accepts a genuine join and fails closed on new or technical details within the length budget', async () => {
  const lines = ['A conversation may help.', 'You can review shared plans.'];
  const rewrite = (text: string) =>
    phrase(lines, 'en', {
      phrase: async () => ({ text, attribution: '✦ AI' }),
    });
  expect(
    (await rewrite('A conversation may help you revisit shared plans.')).aiLine,
  ).toBeTruthy();
  for (const added of [
    'Mars',
    'Surya',
    'Friday',
    '3',
    'house 4',
    'the 7th house',
    'danger',
    'score',
    'marriage',
    'health',
    'December',
    'a ruby',
    'vedic.rule.id',
    'a lottery windfall',
    'next week',
    'May',
    'बुध',
  ]) {
    expect(
      (await rewrite('You may review shared plans with ' + added + '.')).aiLine,
      added,
    ).toBeNull();
  }
  for (const text of [
    'You may.',
    'You may review plans. You can pause. You may reflect.',
    'You may review shared plans. '.repeat(4),
  ]) {
    expect((await rewrite(text)).aiLine).toBeNull();
  }
});
it.each([
  ['kn', 'ನೀವು ಮಾತುಕತೆಗೆ ಸಮಯ ನೀಡಬಹುದು.'],
  ['hi', 'आप बातचीत के लिए समय रख सकते हैं।'],
] as const)('accepts only matching script in %s', async (locale, line) => {
  const rewrite = (text: string) =>
    phrase([line], locale, {
      phrase: async () => ({ text, attribution: '✦ AI' }),
    });
  expect((await rewrite(line)).aiLine).toBe(line);
  expect((await rewrite(line + ' Mars')).aiLine).toBeNull();
});
