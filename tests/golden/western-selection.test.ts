import { beforeAll, it, expect } from 'vitest';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createWesternHoroscopeEngine,
  projectWesternHoroscope,
  type HoroscopeInput,
} from '../../packages/engine-western/src';
import {
  headlineTone,
  rankLines,
  selectHoroscope,
  type SelectionLine,
} from '../../packages/engine-western/src/horoscope-selection';
import {
  method,
  transitReading,
  type Planet,
  type Point,
  type Aspect,
} from '../../packages/engine-western/src/method';
import charts from './western.json';

const input: HoroscopeInput = {
  ...charts.charts[0],
  timePrecision: 'known',
  period: 'day',
  localDate: '2025-03-09',
  viewerTimeZone: 'Asia/Kolkata',
};
let engine: ReturnType<typeof createWesternHoroscopeEngine>;
beforeAll(async () => {
  engine = createWesternHoroscopeEngine(await createSwissEphemeris());
});
const all = new Set(Object.keys(method().rules));
function contact(mover: Planet, target: Point, aspect: Aspect): SelectionLine {
  return {
    mover,
    target,
    aspect,
    readingId: transitReading(mover, target, aspect).readingId,
    exact: true,
    dates: [input.localDate],
    occurrences: [],
  };
}

it.each([
  [
    'en',
    'The Moon opposes your Neptune',
    'You can confirm the meeting place',
    'exact around',
  ],
  [
    'kn',
    'ಚಂದ್ರ ಮತ್ತು ನಿಮ್ಮ ಜನ್ಮಕುಂಡಲಿಯ ನೆಪ್ಚೂನ್ ನಡುವೆ ಎದುರು ದೃಷ್ಟಿ ಉಂಟಾಗುತ್ತದೆ',
    'ಇಂದು ಸಂದೇಶ',
    'ನಿಖರವಾಗುತ್ತದೆ',
  ],
  [
    'hi',
    'गोचर के चंद्र और आपकी कुंडली के नेपच्यून के बीच आमने-सामने का संरेखण बन रहा है',
    'आज संदेश',
    'पर सटीक',
  ],
] as const)(
  'uses approved pair copy, contact grammar, house and local time in %s',
  (locale, caption, reading, time) => {
    const facts = engine.computeFacts({ ...input, localDate: '2025-03-10' });
    const pair = 'western.transit-pairs.moon-neptune-tension';
    const approved = new Set(
      [...all].filter((id) => id.startsWith('western.labels.') || id === pair),
    );
    const view = projectWesternHoroscope(facts, locale, approved);
    expect(view.lines).toHaveLength(1);
    const words = view.lines[0].user_text;
    for (const part of [caption, reading, time]) expect(words).toContain(part);
    if (locale === 'en') {
      expect(words).toContain('The Moon is moving through your third house');
      expect(view.localized_tone).toBe('Steady');
    }
    approved.delete('western.labels.transit-contact');
    expect(projectWesternHoroscope(facts, locale, approved).lines).toEqual([]);
  },
);
it('ranks proven chart rulers, groups by target, then applies the period cap and deterministic ties', () => {
  const exact = contact('moon', 'sun', 'trine'),
    nearer = contact('saturn', 'sun', 'trine');
  const candidates = [
    exact,
    nearer,
    { ...nearer, aspect: 'square' as const, readingId: 'a', exact: false },
    contact('pluto', 'jupiter', 'trine'),
    contact('moon', 'mercury', 'trine'),
    contact('venus', 'neptune', 'opposition'),
  ];
  for (const period of ['day', 'week', 'month'] as const) {
    const result = rankLines(candidates, period, 'jupiter');
    expect(result.lines.map((l) => l.target)).toEqual(
      period === 'day' ? ['jupiter', 'sun'] : ['jupiter', 'sun', 'mercury'],
    );
    expect(result.lines[1]).toEqual(nearer);
    expect(result.alsoPassing).toContain(exact);
    expect(rankLines([...candidates].reverse(), period, 'jupiter')).toEqual(
      result,
    );
  }
  expect(rankLines(candidates, 'day', null).lines[0]).toEqual(nearer);
});
it('takes the headline direction and guards hard outer contacts to the luminaries and angles', () => {
  const headline = contact('saturn', 'sun', 'square');
  expect(
    rankLines(
      [
        headline,
        contact('venus', 'mars', 'trine'),
        contact('moon', 'mercury', 'trine'),
      ],
      'week',
      null,
    ).tone,
  ).toBe('Take care');
  expect(headlineTone(headline, 'support')).toBe('Steady');
  expect(
    headlineTone(contact('moon', 'neptune', 'opposition'), 'caution'),
  ).toBe('Steady');
});
it('merges a return with its conjunction and presents each repeated pass on a single dated line', () => {
  const result = engine.computeFacts({
    ...input,
    period: 'week',
    localDate: '2025-01-19',
  });
  expect(
    result.admin.items
      .filter((i) => i.target === 'sun' && i.mover === 'sun')
      .map((i) => i.aspect)
      .sort(),
  ).toEqual(['conjunction', 'return']);
  const same = [...result.admin.lines, ...result.admin.alsoPassing].filter(
    (i) => i.target === 'sun' && i.mover === 'sun',
  );
  expect(same.map((i) => i.aspect)).toEqual(['return']);
  const mercuryWeek = engine.computeFacts({ ...input, period: 'week', localDate: '2042-01-29' });
  const view = projectWesternHoroscope(
    mercuryWeek,
    'en',
    new Set(
      [...all].filter(
        (id) =>
          id.startsWith('western.labels.') ||
          id === 'western.transit-pairs.mercury-mercury-conjunction',
      ),
    ),
  );
  expect(view.lines).toHaveLength(1);
  expect(view.lines[0].dates).toEqual(['2042-01-29', '2042-02-01']);
});
it('uses Rising and the generic aspect reading only as a fallback', () => {
  const line = contact('moon', 'asc', 'square');
  const base = engine.computeFacts(input);
  const result = { admin: { ...base.admin, lines: [line], alsoPassing: [] } };
  const both = new Set(all);
  let words = projectWesternHoroscope(result, 'en', both).lines[0].user_text;
  expect(words).toContain('your self-expression point');
  both.delete(line.readingId);
  const fallback = projectWesternHoroscope(result, 'en', both).lines[0]
    .user_text;
  expect(fallback).toContain('your self-expression point');
  expect(fallback).not.toBe(words);
  both.delete('western.transits.natal-contact-square');
  expect(projectWesternHoroscope(result, 'en', both).lines).toEqual([]);
});
it('keeps every retrograde pass on one public line and slow-to-outer contacts internal', () => {
  const data = engine.computeFacts({ ...input, period: 'month' }).admin;
  const saturn = data.series!.find(
    (s) => s.mover === 'saturn' && s.target === 'mercury',
  )!;
  const pass = saturn.passes[0];
  const periods = ['01', '10', '20'].map((d) => ({
    ...pass,
    startLocalDate: '2025-03-' + d,
    peakLocalDates: ['2025-03-' + d],
    endLocalDate: '2025-03-' + d,
  }));
  const series = [
    { ...saturn, passes: periods },
    { ...saturn, target: 'uranus' as const },
  ];
  const picked = selectHoroscope(
    [],
    { series, lunations: [] },
    'month',
    null,
    input.viewerTimeZone,
  );
  expect(picked.lines).toHaveLength(1);
  expect(picked.alsoPassing).toEqual([]);
  const view = projectWesternHoroscope(
    { admin: { ...data, ...picked } },
    'en',
    all,
  );
  expect(view.lines[0].dates).toEqual([
    '2025-03-01',
    '2025-03-10',
    '2025-03-20',
  ]);
  expect(view.lines[0].periods).toHaveLength(3);
  expect(view).not.toHaveProperty('lunations');
});
it('withholds house, ruler and clock details for Dev with unknown birth time', () => {
  const data = engine.computeFacts({
    ...input,
    ...charts.charts.find((c) => c.name === 'Dev')!,
    timePrecision: 'unknown',
  });
  expect(data.admin.chartRuler).toBeNull();
  const view = projectWesternHoroscope(data, 'en', all);
  expect(view.lines.length).toBeGreaterThan(0);
  expect(view.lines.length).toBeLessThanOrEqual(2);
  expect(JSON.stringify(view)).not.toMatch(
    /exact around|your Rising|moving through your|readingId|alsoPassing/,
  );
});

it('publishes shared fallback wording once when two different targets have approved captions', () => {
  const facts = engine.computeFacts(input);
  const a = contact('moon', 'sun', 'square'),
    b = contact('venus', 'mars', 'square');
  const result = { admin: { ...facts.admin, lines: [a, b], alsoPassing: [] } };
  const approved = new Set(
    [...all].filter(
      (id) =>
        id.startsWith('western.labels.') ||
        id === 'western.transits.natal-contact-square',
    ),
  );
  const view = projectWesternHoroscope(result, 'en', approved);
  expect(view.lines).toHaveLength(2);
  const sentences = view.lines.flatMap((l) => l.user_text.split(' — '));
  expect(new Set(sentences).size).toBe(sentences.length);
  expect(view.lines[1].user_text).toBe('Venus squares your Mars');
});
