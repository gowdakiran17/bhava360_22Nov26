import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { catalogue } from '@bhava360/i18n';
import type { CompatibilityDTO } from '../../../../api/src/consumer/compatibility';
import { MatchBand, MatchPicker, MatchResults } from './match-view';
import { matchDisplay } from './match-display';

const first = { id: 'asha', name: 'Asha', city: 'Bengaluru', timeZone: 'Asia/Kolkata',
  birthInstantUtc: '1999-01-20T08:30:00Z', timePrecision: 'known' as const, birthStar: null };
const second = { ...first, id: 'ravi', name: 'Ravi', city: 'Mysuru', birthInstantUtc: '1985-08-03T08:40:00Z' };
const fixture = {
  profileId: 'asha', localDate: '2026-12-07', partners: [first, second],
  feed: {
    band: 'Steady', tone: 'good', overview: 'You may find common ground.', aiLine: null,
    checks: [{ factor: 'nadi', sameNadi: true, tone: 'care', band: 'Take care', sentence: 'You may wish to talk.' }],
    western: null, numerology: null, additional: null, ideas: [],
  },
} satisfies CompatibilityDTO;
const noop = () => {};
it.each(['en', 'kn', 'hi'] as const)('keeps the picker, all bands and detail copy in %s', locale => {
  const c = catalogue(locale);
  const selection = renderToStaticMarkup(<MatchPicker locale={locale} people={[first, second]}
    first={first.id} second={second.id} onFirst={noop} onSecond={noop} onAdd={noop} />);
  for (const copy of [c.matchIntro, c.matchFirst, c.matchSecond, c.matchKnow]) expect(selection).toContain(copy);
  const result = matchDisplay(fixture, locale);
  expect(result.bands.nadi).toEqual({ tone: 'Take care', summary: c.matchNadiLine });
  const html = renderToStaticMarkup(<MatchResults locale={locale} result={result} onBand={noop} onShare={noop} />);
  expect(html).toContain(c.matchNadi);
  expect(html).not.toContain(c.matchEight);
  expect(html).not.toContain(c.compatWesternHeading);
  expect(html).not.toContain(c.comingSoon);
  expect(html).not.toMatch(/✦|\d+%|\d+\s*\/\s*36/);
  const nadi = renderToStaticMarkup(<MatchBand locale={locale} result={result} factor="nadi" back={noop} />);
  expect(nadi).toContain(c.matchNadiBody);
  expect(nadi.indexOf(c.matchMoonCheck)).toBeLessThan(nadi.indexOf(c.matchHealthTalk));
  const gana = renderToStaticMarkup(<MatchBand locale={locale} result={{ ...result, bands: { gana: { tone: 'Steady' } } }} factor="gana" back={noop} />);
  expect(gana).toContain(c.matchGanaPart);
  expect(gana).toContain(c.matchDisagreement);
});

it('does not duplicate AI prose in the plain-language overview', () => {
  const aiLine = 'You may find time to talk.';
  const result = matchDisplay({ ...fixture, feed: { ...fixture.feed, overview: aiLine, aiLine } }, 'en');
  expect(result.overview).toBeNull();
  expect(result.aiLine).toBe(aiLine);
});

it.each(['en', 'kn', 'hi'] as const)('shows approved Mars and conversation copy only once in %s', locale => {
  const c = catalogue(locale);
  const result = matchDisplay({ ...fixture, feed: { ...fixture.feed,
    additional: { tone: 'good', band: 'Steady', sentence: c.compatMarsSteadyLine },
    ideas: [
      { kind: 'conversation', sentence: c.compatMarsSteadyLine, ai: false },
      { kind: 'calendar', sentence: c.compatCalendarLine, ai: false },
    ],
  } }, locale);
  const html = renderToStaticMarkup(<MatchResults locale={locale} result={result} onBand={noop} onShare={noop} />);
  expect(html).toContain(c.compatMars);
  expect(html.split(c.compatMarsSteadyLine)).toHaveLength(2);
  expect(html).toContain(c.compatCalendarLine);
  expect(html).not.toContain(c.comingSoon);
});
