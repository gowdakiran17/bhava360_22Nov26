import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { NatalMatch } from '@bhava360/engine-vedic';
import {
  fromVedicToday,
  fromVedicNatalReadings,
  fromVedicWeek,
  fromVedicMonth,
  fromVedicDashaWindow,
  fromVedicTransitAreas,
  fromWesternHoroscope,
  fromNumerology,
} from './signals';

const window = {
  startUtc: '2026-01-01T00:00:00Z',
  endUtc: '2026-01-02T00:00:00Z',
};
const moonRule = 'vedic.transits.moon-moon-house-3';
const segment = {
  ...window,
  moonSign: 1,
  contactAreas: {},
  moonBav: null,
  bavDirection: null,
  lagnaHouse: null,
  antarLinks: [],
  moonStar: 1,
  chandraHouse: 3,
  chandrashtama: false,
  vedha: null,
  reliefs: [],
  chandraDirection: 'support' as const,
  tara: 1,
  taraDirection: 'neutral' as const,
  sav: null,
  savDirection: null,
  antarFocus: null,
  moonOverNatal: null,
  tone: 'Steady' as const,
  ruleIds: [moonRule],
};
it('keeps stable daily factors and local timing for Dev with unknown birth time', () => {
  const facts = {
    dayTone: 'Steady' as const,
    convention: { tier: 'C' as const },
    segments: [segment],
    bestTime: window,
    avoidWindows: [{ ...window, kind: 'vishti' }],
  };
  const { signals, tones } = fromVedicToday(facts);
  expect(tones).toEqual({ vedic: 'Steady' });
  expect(signals.map((s) => s.factor)).toEqual([
    'chandra',
    'tara',
    'best-time',
    'avoid-window',
  ]);
  expect(signals.every((s) => !s.needs.birthTime && s.layer === 'daily')).toBe(
    true,
  );
  expect(signals[0]).toMatchObject({
    direction: 'support',
    readingId: moonRule,
    evidence: ['vedic-today', 'chandra', moonRule, 'Steady'],
  });
  expect(
    fromVedicToday({
      ...facts,
      segments: [{ ...segment, chandraHouse: null, tara: null }],
      bestTime: null,
      avoidWindows: [],
    }).signals,
  ).toEqual([]);
});
it('represents a weekly station at its instant without deriving a weekly tone', () => {
  const e = {
    kind: 'direct-station' as const,
    body: 'mercury' as const,
    date: '2026-01-01',
    atUtc: window.startUtc,
  };
  const r = fromVedicWeek({
    convention: { tier: 'A' },
    days: [],
    highlights: [e],
    fastMovers: [{ body: 'mercury', events: [e], days: [] }],
  });
  expect(r.tones).toEqual({});
  expect(r.signals).toMatchObject([
    {
      factor: 'direct-station',
      layer: 'trigger',
      window: { exactUtc: window.startUtc },
    },
  ]);
});
it('keeps month slow movers in the chapter alongside the original tone', () => {
  const month = {
    ...window,
    localStart: '2026-01-01',
    localEnd: '2026-02-01',
    timeZone: 'UTC',
  };
  const r = fromVedicMonth({
    month,
    convention: { tier: 'C' },
    tone: 'Take care',
    comingUp: [],
    theme: [],
    houses: [],
    background: [
      {
        ...window,
        jupiterHouse: 3,
        saturnHouse: 12,
        phase: 'rising',
        sade: true,
        tag: 'CLASSICAL',
        sav: null,
        bav: null,
        savTag: 'MODERN',
        support: false,
        timing: false,
        ruleIds: [],
      },
    ],
  });
  expect(r.tones).toEqual({ vedic: 'Take care' });
  expect(r.signals.map((s) => s.readingId)).toEqual([
    'vedic.transits.saturn-moon-house-12',
    'vedic.transits.jupiter-moon-house-3',
    'vedic.transits.jupiter-moon-house-3',
    'vedic.transits.sade-sati-rising',
  ]);
  expect(r.signals.every((s) => s.layer === 'chapter')).toBe(true);
});
it('keeps stable month-resolution dasha evidence bounded to the query and drops missing dates', () => {
  const p = {
    level: 'maha' as const,
    startUtc: { month: '2026-01' },
    endUtc: { month: '2026-01' },
    lord: 'mars',
    maha: 'mars',
    clipped: true,
  };
  const r = fromVedicDashaWindow({
    tier: 'C',
    window: {
      windowStartUtc: window.startUtc,
      windowEndUtc: window.endUtc,
      viewerTimeZone: 'Asia/Kolkata',
    },
    focus: {},
    periods: [p, { ...p, endUtc: null }, { ...p, level: 'pratyantar' }],
  });
  expect(r.signals).toMatchObject([
    {
      layer: 'base',
      personalAnchor: 'dasha-lord',
      window,
      readingId: 'vedic.dashas-vimshottari.mars-maha',
      needs: { birthTime: false },
    },
  ]);
  expect(r.signals[0].evidence).toContain('month-resolution');
});
it('keeps the kakshya dependency and removes it at Tier C', () => {
  const row = {
    ...window,
    body: 'saturn' as const,
    reference: 'moon' as const,
    rank: 'primary' as const,
    tag: 'CLASSICAL' as const,
    rule: 'vedic.transits.raw-bav-kakshya',
    sign: 3,
    lord: 'venus',
    contributorMark: true,
  };
  const facts = {
    convention: { tier: 'A' },
    areas: [],
    doubleTransit: [],
    saturn: [],
    natalLinks: [],
    dashaLinks: [],
    kakshya: [row],
  };
  expect(fromVedicTransitAreas(facts).signals).toMatchObject([
    { needs: { birthTime: true }, direction: 'support' },
  ]);
  expect(
    fromVedicTransitAreas({ ...facts, convention: { tier: 'C' } }).signals,
  ).toEqual([]);
});
it('adapts Western exact lines and slow background independently of the system tone', () => {
  const line = {
    mover: 'venus' as const,
    target: 'sun' as const,
    aspect: 'trine' as const,
    readingId: 'western.transit-pairs.venus-sun-harmonious',
    exact: true,
    dates: [],
    occurrences: [
      {
        exactLocal: '2026-01-01T05:30:00+05:30',
        moonHouse: null,
        areas: ['career'],
      },
    ],
  };
  const r = fromWesternHoroscope({
    admin: {
      convention: { timePrecision: 'exact' },
      tone: 'Steady',
      lines: [line],
      chartRuler: null,
      items: [],
      chapter: [
        { ...window, mover: 'jupiter', target: 'mc', aspect: 'square' },
      ],
    },
  });
  expect(r.tones).toEqual({ western: 'Steady' });
  expect(r.signals).toMatchObject([
    { layer: 'chapter', personalAnchor: 'angle', needs: { birthTime: true } },
    {
      layer: 'trigger',
      personalAnchor: 'luminary',
      lifeAreas: ['career'],
      window: { exactUtc: window.startUtc },
    },
  ]);
});
it('uses the KB area map with a generic fallback for earlier numerology results', () => {
  const generic = 'numerology.pythagorean.personal-year',
    specific = generic + '-5';
  const metric = {
    system: 'pythagorean' as const,
    convention: {
      system: 'pythagorean' as const,
      letterMap: null,
      lifePathMethod: null,
      masterPolicy: [],
      transliterationScheme: null,
      calendar: 'gregorian',
      cycleBoundary: 'january-first',
    },
    value: 5,
    chain: [5],
    compound: null,
    sourceEquivalent: null,
    ruler: null,
    ruleIds: [generic, specific],
  };
  const admin = {
    system: 'pythagorean' as const,
    metrics: { 'personal-year': metric },
  };
  expect(fromNumerology({ admin }, window).signals).toMatchObject([
    {
      readingId: specific,
      layer: 'light',
      direction: 'context',
      lifeAreas: ['travel-relocation', 'learning'],
      needs: { birthTime: false },
    },
  ]);
  expect(
    fromNumerology(
      {
        admin: {
          ...admin,
          metrics: { 'personal-year': { ...metric, ruleIds: [generic] } },
        },
      },
      window,
    ).signals[0].readingId,
  ).toBe(generic);
  expect(
    fromNumerology({ admin: { ...admin, system: 'chaldean' } }, window).signals,
  ).toEqual([]);
});
it('imports all engine packages through type-only declarations', () => {
  const source = readFileSync(new URL('./signals.ts', import.meta.url), 'utf8');
  const imports = [
    ...source.matchAll(
      /import\s+(type\s+)?\{[^}]+\}\s+from\s+['"]@bhava360\/engine-(\w+)['"]/g,
    ),
  ];
  expect(imports.map((m) => m[2]).sort()).toEqual([
    'numerology',
    'vedic',
    'western',
  ]);
  expect(imports.every((m) => m[1]?.trim() === 'type')).toBe(true);
});

it('preserves a slow series as separate passes and emits a trigger only at its exact peak', () => {
  const pass = {
    ...window,
    startLocalDate: '2026-01-01',
    endLocalDate: '2026-01-02',
    peakUtc: ['2026-01-01T12:00:00Z'],
    peakLocalDates: ['2026-01-01'],
    clippedStart: false,
    clippedEnd: false,
  };
  const second = {
    ...pass,
    startUtc: '2026-01-08T00:00:00Z',
    endUtc: '2026-01-09T00:00:00Z',
    startLocalDate: '2026-01-08',
    endLocalDate: '2026-01-09',
    peakUtc: [],
    peakLocalDates: [],
  };
  const r = fromWesternHoroscope({
    admin: {
      convention: { timePrecision: 'known' },
      chapter: [],
      lines: [],
      items: [],
      tone: null,
      chartRuler: null,
      series: [
        {
          ...pass,
          mover: 'saturn',
          target: 'sun',
          aspect: 'square',
          endUtc: second.endUtc,
          endLocalDate: second.endLocalDate,
          orbDegrees: 1,
          passes: [pass, second],
          exactUtc: pass.peakUtc,
          ruleIds: ['western.transits.natal-contact-square'],
        },
      ],
    },
  }).signals;
  expect(r.map((s) => [s.layer, s.window])).toEqual([
    ['chapter', window],
    ['trigger', { ...window, exactUtc: pass.peakUtc[0] }],
    ['chapter', { startUtc: second.startUtc, endUtc: second.endUtc }],
  ]);
});

it('keeps yoga rule IDs, grahas and life areas on the birth-time-dependent signal', () => {
  const ruleId = 'vedic.yoga-candidates.brahma';
  const match: NatalMatch = {
    ruleId,
    lifeAreas: ['friends-gains', 'learning'],
    factor: 'yoga',
    layer: 'base',
    evidence: ['jupiter', 'venus', 'mercury'],
  };
  expect(fromVedicNatalReadings([match], window, 'A').signals).toMatchObject([{
    readingId: ruleId,
    lifeAreas: match.lifeAreas,
    factor: 'yoga',
    layer: 'base',
    personalAnchor: 'natal-graha',
    needs: { birthTime: true },
    evidence: ['vedic-natal-readings', 'yoga', ruleId, ...match.evidence],
    tag: 'CLASSICAL',
  }]);
  expect(fromVedicNatalReadings([match], window, 'C').signals).toEqual([]);
});
