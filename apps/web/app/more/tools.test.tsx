import { expect, it } from 'vitest';
import { catalogue } from '@bhava360/i18n';
import { babySoundDisplay } from './baby-names/sounds';
import { mobileDisplay } from './brands/mobile';
import { learnTopics } from './learn/topic-data';
import { nameDisplay } from './name-check/display';
import { toolReportDisplay } from './reports/tool-report';
import { toolsMenu } from './tools-hub';

it('lists the Tools tiles and rows in specification order', () => {
  const more = toolsMenu('en', 5);
  expect(more.tiles.map(([title]) => title)).toEqual(['Compatibility', 'Brands', 'Numerology', 'Western', 'Baby names', 'Practices']);
  expect(more.rows.map(([title]) => title)).toEqual(['Reports', 'Family & friends', 'Name check', 'Learn', 'Premium', 'Me & settings']);
  expect(more.rows[1][1]).toBe('5 profiles');
});

it('lists the five Learn topics in order and localizes every label', () => {
  expect(learnTopics('en').map(({ title }) => title)).toEqual([
    'What is a nakshatra?', 'Rahu Kalam, simply', 'Planet periods (dasha)', 'Why Vedic and Western differ', 'How we calculate',
  ]);
  for (const locale of ['kn', 'hi'] as const) {
    for (const [i, topic] of learnTopics(locale).entries()) expect(topic.title).not.toBe(learnTopics('en')[i].title);
  }
});

it('formats name and mobile placement views from synthetic results', () => {
  const name = { name: 'Asha', number: 5, planet: 'Mercury', origin: { sound: 'A', star: 'Krittika', house: 12 }, needsBirthTime: false };
  expect(nameDisplay(name, 'en')).toMatchObject({
    label: 'A gentle fit', numberLine: 'Name number 5 (Mercury) may lean towards learning, talk and trade.',
  });
  expect(nameDisplay({ ...name, origin: { ...name.origin, house: null }, needsBirthTime: true }, 'en')).toMatchObject({
    soundLine: undefined, needsBirthTime: true,
  });
  const mobile = { name: 'Samsung', slug: 'samsung', sound: 'Sa', group: 'good' as const,
    placement: { star: 'Shatabhisha', pada: 2, sign: 'Aquarius', house: 10 } };
  expect(mobileDisplay(mobile, 'en')).toMatchObject({
    label: 'Supportive', subheading: 'Shatabhisha → 10th house', star: 'Shatabhisha · pada 2',
  });
  expect(mobileDisplay({ ...mobile, placement: { ...mobile.placement, house: 9 } }, 'en').why)
    .toContain('growth, teachers and long journeys');
});

it('formats enabled and disabled tool reports without hardcoding the profile', () => {
  const base = { profileId: 'asha', timeZone: 'Asia/Kolkata', localDate: '2026-12-07' };
  expect(toolReportDisplay({ ...base, kind: 'numerology', reason: 'flag', feed: null }, 'en'))
    .toMatchObject({ kind: 'numerology', birth: undefined });
  expect(toolReportDisplay({ ...base, kind: 'numerology', reason: null, birthDate: '1999-01-20', nameNumber: 5, feed: [
    { key: 'birthday', value: 2, lines: [] }, { key: 'life-path', value: 4, lines: [] },
  ] }, 'en')).toMatchObject({ birthWithPlanet: '2 · Moon', lifeWithPlanet: '4 · Rahu', nameWithPlanet: '5 · Mercury' });
  expect(toolReportDisplay({ ...base, kind: 'western', reason: null, feed: [
    { key: 'sun', value: 'Aquarius', lines: [] }, { key: 'moon', value: 'Pisces', lines: [] },
    { key: 'ascendant', value: null, lines: [] },
  ] }, 'en')).toMatchObject({ sun: 'Aquarius', moon: 'Pisces', rising: null });
});

it('formats the exact sound and filters only annotated examples', () => {
  const feed = { lifePathNumber: 3, star: 'Rohini', pada: 2, rashi: 'Taurus', sounds: ['O', 'Va', 'Vi', 'Vu'], exactSound: 'Va', dueStars: [],
    names: [
      { spelling: 'Varun', gender: 'boy' as const, origin: undefined, sounds: ['Va'], nameNumber: 3, fitsNumerology: true, opening: 'Va', exact: true, meanings: { en: 'Lord of the waters', kn: 'ನೀರಿನ ಅಧಿಪತಿ', hi: 'जल के स्वामी' }, different: false },
      { spelling: 'Vaani', gender: 'girl' as const, origin: undefined, sounds: ['Va'], nameNumber: 3, fitsNumerology: true, opening: 'Va', exact: true, meanings: { en: 'Speech, voice', kn: 'ಮಾತು, ಧ್ವನಿ', hi: 'वाणी, स्वर' }, different: false },
    ] };
  expect(babySoundDisplay(feed, 'en', 'boy')).toMatchObject({
    heading: 'Moon in Rohini, Pada 2: the sound “Va”',
    choices: [{ name: 'Varun', meaning: 'Lord of the waters' }], other: ['O', 'Vi', 'Vu'],
  });
  expect(babySoundDisplay(null, 'hi', 'any').choices).toEqual([]);
  expect(catalogue('hi').toolsNameSounds).not.toBe(catalogue('en').toolsNameSounds);
});
