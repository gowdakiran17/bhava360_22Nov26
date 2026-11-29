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
it('leads with independent agreement and combines same-area opposing evidence without averaging tones', () => {
  const v = signal(),
    agree = run([western, v]);
  expect(agree.admin.evidence.headline.messageKey).toBe('agreement');
  expect(agree.headline.text).toMatch(/career/i);
  expect(agree.admin.evidence.headline.sources).toHaveLength(2);
  const clash = run([v, { ...western, direction: 'caution' }], {
    tones: { vedic: 'Supportive', western: 'Take care' },
  });
  expect(clash.admin.evidence.headline.messageKey).toBe('gentle-conflict');
  expect(clash.tones).toEqual({ vedic: 'Supportive', western: 'Take care' });
  expect(
    run([v, { ...western, factor: v.factor }]).admin.evidence.headline
      .messageKey,
  ).not.toBe('agreement');
});
it('uses Vedic first, a fresh daily signal within that system, and a weekly dasha boundary', () => {
  const old = signal({
    factor: 'mars-phase',
    layer: 'chapter',
    window: { ...window, startUtc: '2026-11-21T00:00:00Z' },
  });
  const fresh = signal({ lifeAreas: ['learning'] });
  const candidates = [{ ...western, lifeAreas: ['money'] }, old, fresh];
  expect(run(candidates).admin.evidence.headline.sources).toEqual([fresh]);
  const edge = signal({
    factor: 'antar-boundary',
    lifeAreas: [],
    personalAnchor: 'dasha-lord',
    window: { ...window, exactUtc: window.startUtc },
  });
  expect(
    run([...candidates, edge], { period: 'week' }).admin.evidence.headline
      .messageKey,
  ).toBe('headline-boundary');
});
it('keeps standalone number context in its tab and leaves an empty reading quiet', () => {
  const n = signal({
    system: 'numerology',
    factor: 'personal-day',
    layer: 'light',
    personalAnchor: 'number',
    direction: 'context',
  });
  expect(run([n]).admin.evidence.headline.sources).toEqual([]);
  expect(run([n]).bySystem.numerology).toHaveLength(1);
  const empty = run([]);
  expect(empty).toMatchObject({
    quiet: true,
    highlights: [],
    chapter: null,
    aiLine: null,
    bestTime: null,
    avoid: [],
    addBirthTime: null,
  });
  expect(empty.admin.evidence.headline.messageKey).toBe('quiet-day');
});
it('obeys period caps and includes one highlight per area on a day', () => {
  const areas = [
    'learning',
    'money',
    'career',
    'health',
    'travel-relocation',
    'children',
  ];
  const rows = areas.flatMap((a) => [
    signal({ lifeAreas: [a] }),
    signal({ factor: 'tara', lifeAreas: [a] }),
  ]);
  const d = run(rows);
  expect(d.highlights).toHaveLength(3);
  expect(
    new Set(
      d.highlights.map(
        (_, i) => d.admin.evidence['highlights.' + i].sources[0].lifeAreas[0],
      ),
    ).size,
  ).toBe(3);
  expect(run(rows, { period: 'week' }).highlights).toHaveLength(5);
  const m = run(rows, { period: 'month' });
  expect(m.highlights).toHaveLength(4);
  expect(m.areas).toHaveLength(3);
  expect(m.headline.text).toBeTruthy();
});
it('rotates quiet copy across ten consecutive dates and ignores expired and future history', () => {
  const history: ComposePeriodInput['history'][number][] = [];
  const texts: string[] = [];
  for (let n = 1; n <= 10; n++) {
    const day = '2026-11-' + String(n).padStart(2, '0');
    const r = run([], { localDate: day, history });
    expect(texts.slice(-7)).not.toContain(r.headline.text);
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
  expect(d.tomorrow?.text).toMatch(/tomorrow/i);
  const days = [23, 24].map((n) => ({
    date: '2026-11-' + n,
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
  expect(w.bestDays).toEqual(days.map((d) => d.date));
  expect(w.bestDaysLine?.text).toMatch(/learning/i);
  expect(w.goGentlyDay?.date).toBe(localDate);
});
it('respects the approval overlay, excludes out-of-window signals, and references recent chapters', () => {
  const id = 'vedic.transits.sade-sati-rising';
  const chapter = signal({ layer: 'chapter', factor: 'rising', readingId: id });
  const without = run([chapter]);
  const approved = run([chapter], { approvedReadingIds: new Set([id]) });
  expect(approved.headline).not.toEqual(without.headline);
  expect(approved.admin.evidence.headline.messageKey).toBe(id);
  expect(approved.chapter?.line).toBeTruthy();
  const h = approved.admin.evidence.chapter;
  expect(
    run([chapter], { history: [{ ...h, localDate: '2026-11-22' }] }).chapter,
  ).toMatchObject({ line: null, referenceDate: '2026-11-22' });
  const other = signal({
    window: {
      startUtc: '2026-11-24T00:00:00Z',
      endUtc: '2026-11-25T00:00:00Z',
    },
  });
  expect(run([other]).quiet).toBe(true);
  const month = run([chapter], { period: 'month' });
  expect(month.chapter?.dates).toEqual([{ start: localDate, end: localDate }]);
});
