import { localizedList } from '@bhava360/core';
import { expect, it } from 'vitest';
import {
  composePeriod,
  projectPeriod,
  type ComposePeriodInput,
} from './compose';
import type { Signal } from './signals';
import { fromVedicToday, fromVedicWeek } from './signals';

const localDate = '2026-11-23'; // Monday
const window = {
  startUtc: localDate + 'T04:00:00Z',
  endUtc: localDate + 'T06:00:00Z',
};
function signal(s: Partial<Signal> = {}): Signal {
  return {
    system: 'vedic',
    factor: 'chandra',
    layer: 'daily',
    direction: 'support',
    lifeAreas: ['career'],
    window,
    needs: { birthTime: false },
    personalAnchor: 'luminary',
    evidence: ['vedic-today', 'chandra'],
    readingId: null,
    tag: 'CLASSICAL',
    ...s,
  };
}
function run(signals: Signal[], extra: Partial<ComposePeriodInput> = {}) {
  return composePeriod({
    period: 'day',
    localDate,
    personId: 'Asha',
    locale: 'en',
    signals,
    tones: {},
    history: [],
    ...extra,
  });
}
const western = signal({
  system: 'western',
  factor: 'trine',
  layer: 'trigger',
  direction: 'support',
  evidence: ['western-horoscope', 'trine'],
});
const pair = 'western.transit-pairs.mercury-moon-harmonious';
const exact = signal({
  ...western,
  contact: { mover: 'mercury', target: 'moon' },
  readingId: pair,
  window: { ...window, exactUtc: window.startUtc },
});
const approvedReadingIds = new Set([pair]);
it('prefers a personal exact contact to the sunrise Moon, with its time and one overall tone', () => {
  const moon = signal({ dayAnchor: true });
  const result = run([moon, exact], {
    approvedReadingIds,
    tones: { vedic: 'Supportive', western: 'Take care' },
  });
  expect(result.admin.evidence.headline.sources).toEqual([exact]);
  expect(result.headline.text).toMatch(/4:00/);
  expect(result.details.tones).toEqual({
    vedic: 'Supportive',
    western: 'Take care',
  });
  expect(result.tone).toBe('Supportive');
  expect(result.headline.text).toContain('flows easily');
  expect(result.bySystem.western).toEqual([]);
  expect(
    run([{ ...exact, contact: { mover: 'moon', target: 'venus' } }], {
      approvedReadingIds,
    }).tone,
  ).toBe('Steady');
  expect(
    run([moon, { ...exact, window }], { approvedReadingIds }).admin.evidence
      .headline.sources,
  ).toEqual([moon]);
});
it('leads with a go-gently day when the week can support its area', () => {
  const gentle = signal({ factor: 'go-gently-day', direction: 'caution' });
  const result = run([gentle, exact], { period: 'week', approvedReadingIds });
  expect(result.admin.evidence.headline.sources).toEqual([gentle]);
  expect(result.highlights[0].area).toMatch(/career/i);
});
it('ranks the antar change before the slow exact and the lunation in a month', () => {
  const antar = signal({ factor: 'antar', window: exact.window });
  const slow = { ...exact, contact: { mover: 'saturn', target: 'moon' } };
  const lunar = {
    ...exact,
    factor: 'lunation-full',
    contact: { mover: 'full', target: 'moon' },
  };
  const result = (rows: Signal[]) =>
    run(rows, { period: 'month', approvedReadingIds }).admin.evidence.headline
      .sources;
  expect(result([lunar, slow, antar])).toEqual([antar]);
  expect(result([lunar, slow])).toEqual([slow]);
  expect(result([lunar])).toEqual([lunar]);
});
it('caps unique readings per system, keeping outer natal targets internal', () => {
  const ids = [1, 2, 3, 4].map((n) => 'vedic.transits.moon-moon-house-' + n);
  const rows = ids.flatMap((readingId) => [
    signal({ readingId }),
    signal({ readingId, factor: 'duplicate' }),
  ]);
  const outer = { ...exact, contact: { mover: 'moon', target: 'pluto' } };
  for (const period of ['day', 'week', 'month'] as const) {
    const r = run([...rows, outer], {
      period,
      approvedReadingIds: new Set([...ids, pair]),
    });
    const lines = [...r.bySystem.vedic, ...r.highlights];
    expect(lines.length).toBe(period === 'day' ? 1 : 3);
    expect(new Set(lines.map((l) => l.text)).size).toBe(lines.length);
    expect(r.bySystem.western).toEqual([]);
    expect(
      Object.values(r.admin.evidence).flatMap((e) => e.sources),
    ).not.toContain(outer);
  }
});
it('rotates quiet copy across ten consecutive dates and ignores expired and future history', () => {
  const history: ComposePeriodInput['history'][number][] = [];
  const texts: string[] = [];
  for (let n = 1; n <= 10; n++) {
    const day = '2026-11-' + String(n).padStart(2, '0');
    const r = run([], { localDate: day, history });
    expect(texts.slice(-2)).not.toContain(r.headline.text);
    texts.push(r.headline.text);
    history.push(r.admin.evidence.headline);
  }
  const base = run([]),
    h = base.admin.evidence.headline;
  expect(
    run([], {
      history: [
        { ...h, localDate: '2026-11-15' },
        { ...h, localDate: '2026-11-24' },
      ],
    }).headline,
  ).toEqual(base.headline);
});
it('produces reproducible, distinct readings for the five synthetic profiles', () => {
  const fixtures = [
    ['Asha', 'career'],
    ['Ravi', 'learning'],
    ['Meera', 'money'],
    ['Kabir', 'family-home'],
    ['Dev', 'travel-relocation'],
  ];
  const outputs = fixtures.map(([personId, area]) => {
    const signals = [
      signal({ lifeAreas: [area] }),
      { ...western, lifeAreas: [area] },
    ];
    const r = run(signals, { personId });
    expect(run([...signals].reverse(), { personId })).toEqual(r);
    return r.headline.text;
  });
  expect(new Set(outputs).size).toBe(5);
});
it.each(['en', 'kn', 'hi'] as const)(
  'retains the Dev reading with one invitation, using public %s copy',
  (locale) => {
    const stable = signal(),
      hidden = signal({
        factor: 'kakshya',
        needs: { birthTime: true },
        evidence: ['PRIVATE_CHAIN'],
      });
    const r = run([stable, hidden, { ...western }], {
      personId: 'Dev',
      tier: 'C',
      locale,
    });
    expect(r.quiet).toBe(false);
    expect(r.addBirthTime?.text).toBeTruthy();
    expect(
      Object.values(r.admin.evidence).filter(
        (e) => e.messageKey === 'add-birth-time',
      ),
    ).toHaveLength(1);
    const publicText = JSON.stringify(projectPeriod(r));
    expect(publicText).not.toMatch(
      /PRIVATE_CHAIN|chandra|CLASSICAL|vedic-today|admin|\{area\}|✦/,
    );
    if (locale !== 'en')
      expect(r.headline.text).toMatch(locale === 'kn' ? /[ಀ-೿]/ : /[ऀ-ॿ]/);
  },
);
it('carries day and week timing from adapters and formats slots in the explicit viewer zone', () => {
  const segment = {
    ...window,
    moonSign: 1,
    contactAreas: {},
    moonBav: null,
    bavDirection: null,
    lagnaHouse: null,
    antarLinks: [],
    moonStar: 1,
    chandraHouse: null,
    chandrashtama: false,
    vedha: null,
    reliefs: [],
    chandraDirection: null,
    tara: null,
    taraDirection: null,
    sav: null,
    savDirection: null,
    antarFocus: null,
    moonOverNatal: null,
    tone: 'Steady' as const,
    ruleIds: [],
  };
  const facts = fromVedicToday({
    convention: { tier: 'C' },
    dayTone: 'Steady',
    segments: [segment],
    bestTime: window,
    avoidWindows: [{ ...window, kind: 'vishti' }],
    tomorrow: 'tomorrow-change',
  });
  const d = run(facts.signals, {
    timeZone: 'Asia/Kolkata',
    tones: facts.tones,
    tier: facts.tier,
  });
  expect(d.addBirthTime?.text).toBeTruthy();
  expect(d.bestTime?.text).toMatch(/9:30|09:30/);
  expect(d.avoid).toHaveLength(1);
  expect(projectPeriod(d)).not.toHaveProperty('tomorrow');
  const days = [23, 24].map((n) => ({
    date: '2026-11-' + n,
    sunriseActivities: { easy: [], good: [] },
    anchorUtc: '2026-11-' + n + 'T05:00:00Z',
    dayTone: 'Steady' as const,
    split: false,
    segments: [
      {
        ...segment,
        startUtc: '2026-11-' + n + 'T00:00:00Z',
        endUtc: '2026-11-' + (n + 1) + 'T00:00:00Z',
      },
    ],
  }));
  const week = fromVedicWeek({
    convention: { tier: 'A' },
    days,
    fastMovers: [],
    highlights: [],
    bestDays: days.map((d) => ({
      date: d.date,
      area: 'learning',
      tone: d.dayTone,
    })),
    goGentlyDay: localDate,
  });
  const w = run(week.signals, { period: 'week' });
  expect(w.strip).toHaveLength(7);
  expect(w.strip[0].tone).toBe('Steady');
  expect(w.strip[2].tone).toBeNull();
  expect(w.bestDays).toEqual([]);
  expect(w.bestDaysLine).toBeNull();
  expect(w.goGentlyDay?.date).toBe(localDate);
});
it('requires approved readings in the body and rejects out-of-window signals', () => {
  const id = 'vedic.transits.sade-sati-rising';
  const chapter = signal({ layer: 'chapter', factor: 'rising', readingId: id });
  expect(run([chapter]).bySystem.vedic).toEqual([]);
  expect(
    run([chapter], { approvedReadingIds: new Set([id]) }).bySystem.vedic,
  ).toHaveLength(1);
  expect(
    run([
      signal({
        window: {
          startUtc: '2026-11-24T00:00:00Z',
          endUtc: '2026-11-25T00:00:00Z',
        },
      }),
    ]).quiet,
  ).toBe(true);
});

it('allows a non-Moon softening vote and protects the sunrise caution grades', () => {
  const sunrise = signal({ dayAnchor: true, direction: 'caution' });
  const options = {
    approvedReadingIds,
    tones: { vedic: 'Take care', western: 'Supportive' } as const,
  };
  const moon = { ...exact, contact: { mover: 'moon', target: 'sun' } };
  expect(run([sunrise, moon], options).tone).toBe('Take care');
  expect(run([sunrise, moon, exact], options).tone).toBe('Steady');
  for (const [grade, expected] of [
    [3, 'Steady'],
    [5, 'Steady'],
    [7, 'Take care'],
  ] as const) {
    const tara = signal({
      dayAnchor: true,
      factor: 'tara',
      evidence: ['vedic-today', 'tara', String(grade)],
    });
    expect(run([sunrise, tara, moon, exact], options).tone).toBe(expected);
  }
  expect(
    run(
      [{ ...sunrise, evidence: ['vedic.transits.chandrashtama-day'] }, exact],
      options,
    ).tone,
  ).toBe('Take care');
});

it('joins Indic planet names without a final comma for pairs and longer lists', () => {
  expect(localizedList(['ಸೂರ್ಯ', 'ಬುಧ', 'ಶುಕ್ರ', 'ಕೇತು'], 'kn')).toBe(
    'ಸೂರ್ಯ, ಬುಧ, ಶುಕ್ರ ಮತ್ತು ಕೇತು',
  );
  expect(localizedList(['सूर्य', 'बुध', 'शुक्र', 'केतु'], 'hi')).toBe(
    'सूर्य, बुध, शुक्र और केतु',
  );
  expect(localizedList(['मंगल', 'शनि'], 'hi')).toBe('मंगल और शनि');
});
it('keeps the Saturn phase and antar when the slow headline uses the first Vedic slot', () => {
  const make = (factor: string, readingId: string, body = '') =>
    signal({
      factor,
      readingId,
      layer: 'chapter',
      evidence: [factor, readingId, body],
    });
  const rows = [
    make('slow-span', 'vedic.transits.jupiter-moon-house-7', 'jupiter'),
    make('closing', 'vedic.transits.sade-sati-closing'),
    make('antar', 'vedic.dashas-vimshottari.mercury-ketu-antar'),
    make('pratyantar', 'vedic.dashas-vimshottari.pratyantar-mars'),
  ];
  const r = run(rows, {
    period: 'month',
    approvedReadingIds: new Set(rows.map((s) => s.readingId!)),
  });
  expect(r.admin.evidence.headline.sources).toEqual([rows[0]]);
  expect(r.admin.evidence['bySystem.vedic.0'].sources).toEqual([rows[1]]);
  expect(r.admin.evidence['bySystem.vedic.1'].sources).toEqual([rows[2]]);
});

it('keeps the adverse star reflection on a repeat day and rotates a previous headline tail', () => {
  const tara = signal({
    factor: 'tara',
    dayAnchor: true,
    direction: 'caution',
    evidence: ['tara', '5'],
  });
  const activity = signal({
    factor: 'sunrise-activity',
    evidence: ['good-travel'],
  });
  const options = { tones: { vedic: 'Take care' } as const };
  const first = run([tara, activity], options);
  const caution = first.bySystem.vedic[0].text;
  expect(first.admin.evidence['bySystem.vedic.0'].messageKey).toMatch(
    /^star-caution-/,
  );
  const next = run([tara, activity], {
    ...options,
    history: [
      {
        messageKey: 'headline-day',
        variant: 0,
        localDate: '2026-11-22',
        text: 'Earlier headline. ' + caution,
      },
    ],
  });
  expect(next.bySystem.vedic).toHaveLength(1);
  expect(next.bySystem.vedic[0].text).not.toBe(caution);
  const easy = run([tara, { ...activity, evidence: ['easy-travel'] }], options);
  expect(
    Object.values(easy.admin.evidence).some((e) =>
      e.messageKey.startsWith('easy-travel-'),
    ),
  ).toBe(true);
});

it('lets a Western caution temper a supportive Naidhana day and cites its deciding contact', () => {
  const tara = signal({
    factor: 'tara',
    dayAnchor: true,
    evidence: ['tara', '7'],
  });
  const voter = {
    ...exact,
    direction: 'caution' as const,
    factor: 'opposition',
  };
  const day = run([tara, voter], {
    tones: { vedic: 'Supportive' },
    approvedReadingIds,
  });
  expect(day.tone).toBe('Steady');
  expect(day.admin.evidence.tone.sources).toContain(voter);
});

it('keeps a repeated sunrise house caution alongside the Western headline', () => {
  const readingId = 'vedic.transits.moon-moon-house-9';
  const source = signal({ readingId, dayAnchor: true, direction: 'caution' });
  const moon = { ...exact, contact: { mover: 'moon', target: 'sun' } };
  const options = {
    tones: { vedic: 'Take care' } as const,
    approvedReadingIds: new Set([readingId, pair]),
  };
  const original = run([source, moon], options).bySystem.vedic[0];
  const day = run([source, moon], {
    ...options,
    history: [
      {
        localDate: '2026-11-22',
        variant: 0,
        messageKey: readingId,
        text: original.text,
      },
    ],
  });
  expect(day.bySystem.vedic).toContainEqual(original);
  expect(day.admin.evidence['bySystem.vedic.0'].sources).toContain(source);
});

it('pins the adverse seventh star even when yesterday used its first caution', () => {
  const tara = signal({
    factor: 'tara',
    dayAnchor: true,
    direction: 'caution',
    evidence: ['tara', '7'],
  });
  const first = run([tara], { tones: { vedic: 'Take care' } });
  const result = run([tara], {
    tones: { vedic: 'Take care' },
    history: [
      {
        localDate: '2026-11-22',
        messageKey: 'star-caution-1',
        text: first.bySystem.vedic[0].text,
        variant: 1,
      },
    ],
  });
  expect(result.admin.evidence['bySystem.vedic.0'].messageKey).toBe(
    'star-caution-1',
  );
});
it('excludes a natal Moon from the generic over-natal planet sentence', () => {
  const id = 'vedic.transits.over-natal-graha';
  const result = run(
    [
      signal({
        factor: 'moon-over-natal',
        readingId: id,
        evidence: [id, 'moon'],
      }),
    ],
    { approvedReadingIds: new Set([id]) },
  );
  expect(result.bySystem.vedic).toEqual([]);
});
