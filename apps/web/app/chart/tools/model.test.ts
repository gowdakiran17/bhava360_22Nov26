import { catalogue, chartToolsCatalogue } from '@bhava360/i18n';
import { expect, it } from 'vitest';
import { chartToolDisplay, chartToolLinks } from './model';
import { chartToolSample } from './sample';

it.each([
  ['reading', ['Jupiter · Pisces · 11th house', 'Moon · Aquarius · 10th house', 'Venus · Capricorn · 9th house', 'Saturn · Aries · 12th house']],
  ['yogas', ['Durudhara yoga', 'Jupiter in its own sign']],
  ['doshas', ['Mangal (Kuja) dosha', 'Kaal Sarp', 'Sun with Ketu in the 9th']],
  ['strength', ['Jupiter', 'Venus', 'Moon', 'Saturn']],
  ['ashtakavarga', ['11th', '10th', '12th']],
] as const)('keeps %s copy and section order', (view, labels) => {
  const sample = chartToolSample('en');
  const display = chartToolDisplay(view, sample[view], 'en');
  expect(display.rows).toHaveLength(labels.length);
  labels.forEach((label, index) => expect(display.rows[index].title).toContain(label));
  expect(JSON.stringify(display)).not.toMatch(/✦|\d%|\b(?:score|bindus?|gems?|lucky|danger|guarantee)\b/i);
  for (const locale of ['kn', 'hi'] as const) {
    const copy = chartToolsCatalogue(locale);
    expect(Object.keys(copy)).toEqual(Object.keys(chartToolsCatalogue('en')));
    expect(Object.values(copy).filter(value => !/\p{Script=Kannada}|\p{Script=Devanagari}/u.test(value))).toEqual([]);
    expect(chartToolDisplay(view, chartToolSample(locale)[view], locale).title).not.toEqual(display.title);
  }
});

it('keeps sections when the reading has no approved copy', () => {
  const display = chartToolDisplay('reading', [{ planet: 'moon', sign: 2, house: null, line: null }], 'en');
  expect(display.rows).toEqual([{ key: 'moon', title: 'Moon · Taurus', line: catalogue('en').chartReadingUnavailable }]);
});

it('links the tools using the active period caption', () => {
  const { tiles, links } = chartToolLinks('en', 'Jupiter to Jan 2030');
  expect(tiles.map(([path]) => path)).toEqual([
    '/chart', '/chart/reading', '/chart/details', '/chart/dasha', '/chart/yogas', '/chart/transits',
  ]);
  expect(tiles[3][2]).toBe('Jupiter to Jan 2030');
  expect(links[0]).toEqual(['/chart/doshas', 'Doshas', 'Calm notes on common patterns']);
});
