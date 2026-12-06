import type {
  createVedicTodayEngine,
  createVedicWeekEngine,
  createVedicMonthEngine,
  createVedicTransitAreaEngine,
  createVedicDashaWindowEngine,
} from '@bhava360/engine-vedic';
import type { createWesternHoroscopeEngine } from '@bhava360/engine-western';
import type { createNumerologyEngine } from '@bhava360/engine-numerology';
import { Temporal } from '@js-temporal/polyfill';
import {
  rules,
  matrix,
  numberAreas,
  aspectFamilies,
  planetAreas,
} from './signal-catalogue';

export type PeriodKind = 'day' | 'week' | 'month';
export type SystemTone = 'Supportive' | 'Steady' | 'Take care';
type System = 'vedic' | 'western' | 'numerology';
type Window = { startUtc: string; endUtc: string; exactUtc?: string };
type Anchor =
  | 'dasha-lord'
  | 'lagna-lord'
  | 'luminary'
  | 'angle'
  | 'natal-graha'
  | 'janma-star'
  | 'number';
export interface Signal {
  system: System;
  factor: string;
  layer: 'base' | 'chapter' | 'trigger' | 'daily' | 'light';
  direction: 'support' | 'caution' | 'context';
  lifeAreas: string[];
  window: Window;
  needs: { birthTime: boolean };
  personalAnchor: Anchor;
  evidence: string[];
  readingId: string | null;
  tag: string;
  /** The actual sunrise (or polar working anchor) lies in this segment. */
  dayAnchor?: boolean;
  contact?: { mover: string; target: string };
}
const defaults = {
  layerMap: {
    dasha: 'base',
    slowTransit: 'chapter',
    exact: 'trigger',
    dailyMoon: 'daily',
    personalCycle: 'light',
  },
  anchors:
    'period lord, natal target, Moon, birth star or cycle number by factor',
  numerologyReading: 'number-specific when present, otherwise generic',
} as const;
export interface PeriodSignals {
  tier?: 'A' | 'B' | 'C';
  signals: Signal[];
  tones: Partial<Record<System, SystemTone>>;
  convention: { defaults: typeof defaults };
}
type Facts<
  F extends (...args: never[]) => {
    computeFacts: (...args: never[]) => unknown;
  },
> = ReturnType<ReturnType<F>['computeFacts']>;
type Today = Facts<typeof createVedicTodayEngine>;
type Week = Facts<typeof createVedicWeekEngine>;
type Month = Facts<typeof createVedicMonthEngine>;
type Areas = Facts<typeof createVedicTransitAreaEngine>;
type Dasha = Facts<typeof createVedicDashaWindowEngine>;
type Western = Facts<typeof createWesternHoroscopeEngine>['admin'];
type Num = Facts<typeof createNumerologyEngine>['admin'];
const slow = (g: string) =>
  ['saturn', 'jupiter', 'uranus', 'neptune', 'pluto'].includes(g);
const instant = (at: string): Window => ({
  startUtc: at,
  endUtc: at,
  exactUtc: at,
});
// A target denotes the natal anchor; the moving body remains separate evidence.
const anchor = (target: string): Anchor =>
  target === 'asc' || target === 'mc'
    ? 'angle'
    : target === 'sun' || target === 'moon'
      ? 'luminary'
      : 'natal-graha';
type Tiered<
  T extends { convention: { tier: string } },
  K extends keyof T,
> = Pick<T, K> & { convention: Pick<T['convention'], 'tier'> };
type Detail = {
  ids?: readonly string[];
  areas?: string[];
  direction?: string | null;
  rows?: string[];
  exactBounds?: boolean;
  dayAnchor?: boolean;
  contact?: Signal['contact'];
  tag?: string;
  evidence?: string[];
};
function collector(
  system: System,
  engine: string,
  tier: string,
  tone?: string | null,
) {
  const result: PeriodSignals = {
    ...(system !== 'numerology' &&
    (tier === 'A' || tier === 'B' || tier === 'C')
      ? { tier }
      : {}),
    signals: [],
    tones:
      tone === 'Supportive' || tone === 'Steady' || tone === 'Take care'
        ? { [system]: tone }
        : {},
    convention: { defaults },
  };
  function add(
    factor: string,
    layer: Signal['layer'],
    personalAnchor: Anchor,
    window: Window,
    detail: Detail = {},
  ) {
    const rows = detail.rows ?? [],
      ids = detail.ids ?? [];
    const unavailable = (row: string, level: string) =>
      matrix[row][level] === 'hide' ||
      (detail.exactBounds === true &&
        matrix[row][level] === 'month-resolution');
    if (rows.some((row) => unavailable(row, tier))) return;
    const readingId = ids[0] ?? null;
    const direction =
      detail.direction ??
      (readingId ? rules[readingId]?.rule.evidence.direction : null);
    result.signals.push({
      system,
      ...(detail.dayAnchor !== undefined
        ? { dayAnchor: detail.dayAnchor }
        : {}),
      ...(detail.contact ? { contact: detail.contact } : {}),
      factor,
      layer,
      personalAnchor,
      window: {
        startUtc: window.startUtc,
        endUtc: window.endUtc,
        ...(window.exactUtc ? { exactUtc: window.exactUtc } : {}),
      },
      direction:
        direction === 'support' || direction === 'caution'
          ? direction
          : 'context',
      lifeAreas: [
        ...new Set(
          detail.areas ?? ids.flatMap((id) => rules[id]?.rule.life_areas ?? []),
        ),
      ],
      needs: { birthTime: rows.some((row) => unavailable(row, 'C')) },
      evidence: [engine, factor, ...ids, ...(detail.evidence ?? [])],
      readingId,
      tag: detail.tag ?? 'MODERN/POPULAR',
    });
  }
  return { result, add };
}
type Add = ReturnType<typeof collector>['add'];
function segments(add: Add, segments: Today['segments'], anchorUtc?: string) {
  for (const s of segments) {
    const dayAnchor =
      anchorUtc === undefined
        ? undefined
        : Temporal.Instant.compare(anchorUtc, s.startUtc) >= 0 &&
          Temporal.Instant.compare(anchorUtc, s.endUtc) < 0;
    if (dayAnchor === false) continue;
    if (s.chandraHouse !== null && s.chandraDirection)
      add('chandra', 'daily', 'luminary', s, {
        ids: s.ruleIds,
        dayAnchor,
        evidence: [s.tone, ...s.reliefs],
        direction: s.chandraDirection,
        rows: ['chandra-bala'],
        tag: 'CLASSICAL',
      });
    if (s.tara !== null && s.taraDirection)
      add('tara', 'daily', 'janma-star', s, {
        direction: s.taraDirection,
        dayAnchor,
        rows: ['tara-bala'],
        evidence: ['vedic/muhurta/ranking-policy.yaml', String(s.tara)],
        tag: 'CLASSICAL',
      });
    if (s.moonBav)
      add('moon-bav', 'daily', 'natal-graha', s, {
        rows: ['bav', 'kakshya'],
        direction: s.bavDirection,
        evidence: [
          String(s.moonBav.bindus),
          s.moonBav.lord,
          String(s.moonBav.contributorBit),
        ],
        tag: 'CLASSICAL',
      });
    if (s.lagnaHouse !== null)
      add('lagna-tie', 'daily', 'lagna-lord', s, {
        rows: ['lagna'],
        evidence: [String(s.lagnaHouse)],
        tag: 'MODERN',
      });
    if (s.antarFocus)
      add('antar-focus', 'base', 'dasha-lord', s, {
        areas: s.antarFocus.areas,
        rows: ['lagna'],
        evidence: [s.antarFocus.lord, ...s.antarLinks],
        tag: 'MODERN',
      });
    const grahas = (s.moonOverNatal ?? []).filter((g) => g !== 'moon');
    if (grahas.length) {
      add('moon-over-natal', 'daily', anchor(grahas[0]), s, {
        rows: ['transit-strength'],
        ids: ['vedic.transits.over-natal-graha'],
        evidence: grahas,
        areas: grahas.map((g) => s.contactAreas[g]).filter(Boolean),
        tag: 'POPULAR',
        dayAnchor,
      });
    }
  }
}
export function fromVedicToday(
  f: Tiered<Today, 'dayTone' | 'segments' | 'bestTime' | 'avoidWindows'> &
    Partial<Pick<Today, 'tomorrow' | 'sunriseActivities'>> & {
      convention: { anchorUtc?: string };
    },
) {
  const { result, add } = collector(
    'vedic',
    'vedic-today',
    f.convention.tier,
    f.dayTone,
  );
  segments(add, f.segments, f.convention.anchorUtc);
  const anchor = f.segments.find(
    (s) =>
      f.convention.anchorUtc &&
      Temporal.Instant.compare(s.startUtc, f.convention.anchorUtc) <= 0 &&
      Temporal.Instant.compare(f.convention.anchorUtc, s.endUtc) < 0,
  );
  if (anchor && f.sunriseActivities) {
    const { good, easy } = f.sunriseActivities;
    const key = easy.length
      ? 'easy-' + easy[0]
      : good.length
        ? 'good-' + good[0]
        : null;
    if (key)
      add('sunrise-activity', 'daily', 'natal-graha', anchor, {
        evidence: [key],
      });
  }
  if (f.tomorrow && f.segments.length)
    add(f.tomorrow, 'daily', 'luminary', f.segments.at(-1)!, {
      rows: ['daily-panchang'],
    });
  if (f.bestTime)
    add('best-time', 'daily', 'luminary', f.bestTime, {
      direction: 'support',
      rows: ['daily-panchang'],
    });
  for (const w of f.avoidWindows)
    add('avoid-window', 'daily', 'luminary', w, {
      direction: 'caution',
      rows: ['daily-panchang'],
      evidence: [
        w.kind,
        ...(w.yamaganda ? [w.yamaganda.startUtc, w.yamaganda.endUtc] : []),
      ],
    });
  return result;
}
export function fromVedicWeek(
  f: Tiered<Week, 'days' | 'fastMovers' | 'highlights'> &
    Partial<Pick<Week, 'bestDays' | 'goGentlyDay' | 'tone'>>,
  overallTone?: (day: Week['days'][number]) => SystemTone,
) {
  const { result, add } = collector(
    'vedic',
    'vedic-week',
    f.convention.tier,
    f.tone,
  );
  for (const day of f.days) {
    segments(add, day.segments);
    if (!day.segments.length) continue;
    const window = {
      startUtc: day.segments[0].startUtc,
      endUtc: day.segments.at(-1)!.endUtc,
    };
    const segment = day.segments.find(
      (s) =>
        Temporal.Instant.compare(s.startUtc, day.anchorUtc) <= 0 &&
        Temporal.Instant.compare(day.anchorUtc, s.endUtc) < 0,
    );
    const ids =
      segment?.ruleIds.filter((id) =>
        id.startsWith('vedic.transits.moon-moon-house-'),
      ) ?? [];
    const tone = overallTone?.(day) ?? day.dayTone;
    add('day-tone', 'daily', 'luminary', window, {
      ids,
      evidence: [tone],
      direction:
        day.dayTone === 'Supportive'
          ? 'support'
          : day.dayTone === 'Take care'
            ? 'caution'
            : 'neutral',
    });
    if (f.bestDays?.some((d) => d.date === day.date))
      add('best-day', 'daily', 'luminary', window, { ids, evidence: [tone] });
    if (day.date === f.goGentlyDay) {
      add('go-gently-day', 'daily', 'luminary', window, {
        ids: segment?.ruleIds,
        direction: 'caution',
        evidence: [
          day.dayTone,
          ...(segment?.taraDirection === 'caution' &&
          day.sunriseActivities.easy.length
            ? ['easy-' + day.sunriseActivities.easy[0]]
            : []),
        ],
      });
    }
  }
  for (const mover of f.fastMovers) {
    for (const e of mover.events)
      add(e.kind, 'trigger', anchor(e.body), instant(e.atUtc), {
        evidence: [e.body],
      });
    for (const [i, d] of mover.days.entries()) {
      const spans = f.days[i].segments;
      if (d.ruleId && spans.length)
        add(
          'fast-transit',
          'daily',
          'luminary',
          {
            startUtc: spans[0].startUtc,
            endUtc: spans[spans.length - 1].endUtc,
          },
          {
            ids: [d.ruleId],
            direction: d.effective,
            rows: ['moon-transits'],
            evidence: [mover.body],
          },
        );
    }
  }
  for (const h of f.highlights)
    if (h.kind === 'maha' || h.kind === 'antar')
      add(h.kind + '-boundary', 'trigger', 'dasha-lord', instant(h.atUtc), {
        ids: 'ruleId' in h ? [String(h.ruleId)] : [],
        rows: ['peak-day'],
      });
  return result;
}
type Active = Dasha['periods'][number];
function period(
  add: Add,
  p: Active,
  window: Window,
  zone: string,
  areas?: string[],
  frame?: string,
) {
  if (!p.startUtc || !p.endUtc) return;
  const coarse = typeof p.startUtc !== 'string' || typeof p.endUtc !== 'string';
  function edge(stamp: NonNullable<Active['startUtc']>, last: boolean) {
    if (typeof stamp === 'string') return stamp;
    const month = Temporal.PlainYearMonth.from(stamp.month).add({
      months: last ? 1 : 0,
    });
    const bound = month
      .toPlainDate({ day: 1 })
      .toZonedDateTime(zone)
      .toInstant();
    const limit = last ? window.endUtc : window.startUtc;
    return (
      last
        ? Temporal.Instant.compare(bound, limit) > 0
        : Temporal.Instant.compare(bound, limit) < 0
    )
      ? limit
      : bound.toString();
  }
  const startUtc = edge(p.startUtc, false),
    endUtc = edge(p.endUtc, true);
  if (Temporal.Instant.compare(startUtc, endUtc) >= 0) return;
  const slug =
    p.level === 'maha'
      ? p.lord + '-maha'
      : p.level === 'antar'
        ? p.maha + '-' + p.lord + '-antar'
        : 'pratyantar-' + p.lord;
  add(
    p.level,
    'base',
    'dasha-lord',
    { startUtc, endUtc },
    {
      ids: ['vedic.dashas-vimshottari.' + slug],
      areas,
      rows: [
        p.level === 'pratyantar' ? 'pratyantar-windows' : p.level + '-dates',
        ...(frame === 'lagna' ? ['houses-from-lagna'] : []),
      ],
      exactBounds: !coarse,
      evidence: [p.lord, coarse ? 'month-resolution' : 'dated'],
    },
  );
}
export function fromVedicDashaWindow(
  f: Pick<Dasha, 'tier' | 'periods' | 'window' | 'focus'>,
) {
  const { result, add } = collector('vedic', 'vedic-dasha-window', f.tier);
  for (const p of f.periods) {
    const focus = f.focus[p.lord];
    period(
      add,
      p,
      { startUtc: f.window.windowStartUtc, endUtc: f.window.windowEndUtc },
      f.window.viewerTimeZone,
      focus?.areas,
      focus?.frame,
    );
  }
  return result;
}
export function fromVedicMonth(
  f: Tiered<
    Month,
    'tone' | 'month' | 'houses' | 'background' | 'comingUp' | 'theme'
  >,
) {
  const { result, add } = collector(
    'vedic',
    'vedic-month',
    f.convention.tier,
    f.tone,
  );
  for (const p of f.theme) period(add, p, f.month, f.month.timeZone);
  // Dasha boundaries can subdivide the same two slow-planet placements.
  // Only a change of house starts a new span for the month headline.
  const spans: Pick<
    Month['background'][number],
    'startUtc' | 'endUtc' | 'saturnHouse' | 'jupiterHouse'
  >[] = [];
  for (const b of f.background) {
    const prior = spans.at(-1);
    if (
      prior &&
      prior.endUtc === b.startUtc &&
      prior.saturnHouse === b.saturnHouse &&
      prior.jupiterHouse === b.jupiterHouse
    )
      prior.endUtc = b.endUtc;
    else spans.push({ ...b });
  }
  for (const span of spans) {
    for (const body of ['saturn', 'jupiter'] as const) {
      const house = body === 'saturn' ? span.saturnHouse : span.jupiterHouse;
      if (house === null) continue;
      const slug =
        body === 'saturn' && house === 1
          ? 'saturn-moon'
          : body + '-moon-house-' + house;
      add('slow-span', 'chapter', 'luminary', span, {
        ids: ['vedic.transits.' + slug],
        rows: ['moon-transits'],
        evidence: [body],
        tag: 'CLASSICAL',
      });
    }
  }
  for (const [index, b] of f.background.entries()) {
    const previous = f.background[index - 1];
    for (const body of ['saturn', 'jupiter'] as const) {
      const field = body === 'saturn' ? 'saturnHouse' : 'jupiterHouse';
      const house = b[field];
      if (
        previous &&
        previous[field] !== null &&
        house !== null &&
        previous[field] !== house
      ) {
        const slug =
          body === 'saturn' && house === 1
            ? 'saturn-moon'
            : body + '-moon-house-' + house;
        add('moon-sign-ingress', 'trigger', 'luminary', instant(b.startUtc), {
          ids: ['vedic.transits.' + slug],
          rows: ['moon-transits'],
          evidence: [body],
        });
      }
    }
    if (b.jupiterHouse !== null)
      add('jupiter-phase', 'chapter', 'luminary', b, {
        ids: ['vedic.transits.jupiter-moon-house-' + b.jupiterHouse],
        rows: ['moon-transits'],
        tag: 'CLASSICAL',
      });
    if (b.saturnHouse !== null)
      add(b.phase ?? 'saturn-phase', 'chapter', 'luminary', b, {
        ids: [
          ...(b.sade ? ['vedic.transits.sade-sati-' + b.phase] : []),
          ...b.ruleIds,
          'vedic.transits.saturn-moon-house-' + b.saturnHouse,
        ],
        rows: ['moon-transits'],
        tag: b.tag ?? 'CLASSICAL',
      });
  }
  for (const h of f.houses)
    for (const w of h.intervals)
      if (w.house !== null)
        add('fast-transit', 'daily', 'luminary', w, {
          ids: ['vedic.transits.' + h.body + '-moon-house-' + w.house],
          direction: w.effective,
          rows: ['moon-transits'],
          tag: 'CLASSICAL',
        });
  for (const e of f.comingUp)
    add(
      e.kind,
      'trigger',
      e.kind === 'antar' ? 'dasha-lord' : anchor(e.body),
      instant(e.atUtc),
      { evidence: [e.body], rows: e.kind === 'antar' ? ['peak-day'] : [] },
    );
  return result;
}
export function fromVedicTransitAreas(
  f: Tiered<
    Areas,
    | 'areas'
    | 'doubleTransit'
    | 'saturn'
    | 'dashaLinks'
    | 'natalLinks'
    | 'kakshya'
  >,
) {
  const { result, add } = collector(
    'vedic',
    'vedic-transit-areas',
    f.convention.tier,
  );
  const ref = (r: string) =>
    r === 'lagna' ? 'lagna-transits' : 'moon-transits';
  for (const a of f.areas)
    for (const [direction, rows] of [
      ['support', a.support],
      ['caution', a.challenge],
      ['caution', a.watches],
    ] as const) {
      for (const c of rows)
        add(
          'area-' + direction,
          slow(c.body) ? 'chapter' : 'daily',
          c.reference === 'lagna' ? 'lagna-lord' : 'luminary',
          c,
          {
            ids: [c.rule],
            areas: [a.area],
            direction,
            rows: [
              ref(c.reference),
              ...c.reasons.filter((r) => r === 'sav' || r === 'bav'),
              ...(c.reasons.includes('double-transit')
                ? ['transit-strength']
                : []),
            ],
            evidence: [c.body, c.reference, ...c.reasons],
            tag: c.tag,
          },
        );
    }
  for (const d of f.doubleTransit)
    add(
      'double-transit',
      'chapter',
      d.reference === 'lagna' ? 'lagna-lord' : 'luminary',
      d,
      { rows: [ref(d.reference)], ids: [d.rule], areas: [d.area], tag: d.tag },
    );
  for (const p of f.saturn)
    add(p.phase, 'chapter', 'luminary', p, {
      ids: [p.rule],
      rows: ['moon-transits'],
      tag: p.tag,
    });
  for (const c of f.dashaLinks)
    add(
      'over-dasha-lord',
      slow(c.body) ? 'chapter' : 'daily',
      'dasha-lord',
      c,
      {
        ids: [c.rule],
        rows: [ref(c.reference), 'transit-strength'],
        evidence: [c.body, c.target, c.reference, ...c.levels],
        tag: c.tag,
      },
    );
  for (const c of f.natalLinks)
    add(
      'over-natal-graha',
      slow(c.body) ? 'chapter' : 'daily',
      anchor(c.target),
      c,
      {
        ids: [c.rule],
        rows: [ref(c.reference), 'transit-strength'],
        evidence: [c.body, c.target, c.reference],
        tag: c.tag,
      },
    );
  for (const k of f.kakshya)
    if (k.contributorMark)
      add('kakshya', 'chapter', 'natal-graha', k, {
        rows: ['kakshya'],
        ids: [k.rule],
        direction: 'support',
        evidence: [k.body, k.lord],
        tag: k.tag,
      });
  return result;
}
export function fromWesternHoroscope({
  admin: f,
}: {
  admin: Pick<
    Western,
    | 'lines'
    | 'chapter'
    | 'series'
    | 'returnTheme'
    | 'items'
    | 'tone'
    | 'lunations'
    | 'chartRuler'
  > & { convention: Pick<Western['convention'], 'timePrecision'> };
}) {
  const precision = f.convention.timePrecision,
    tier =
      precision === 'known' || precision === 'exact'
        ? 'A'
        : precision === 'unknown' || precision === '±1 h'
          ? 'C'
          : 'B';
  const { result, add } = collector(
    'western',
    'western-horoscope',
    tier,
    f.tone,
  );
  function contact(
    mover: string,
    target: string,
    aspect: string,
    window: Window,
    ids: string[],
    areas?: string[],
    houseBased = false,
  ) {
    const base = anchor(target);
    const personalAnchor =
      base === 'natal-graha' && target === f.chartRuler ? 'lagna-lord' : base;
    add(
      aspect,
      window.exactUtc ? 'trigger' : slow(mover) ? 'chapter' : 'daily',
      personalAnchor,
      window,
      {
        ids,
        areas:
          mover === 'pluto' && target === 'mc'
            ? ['career']
            : areas?.length
              ? areas
              : (planetAreas[mover] ?? planetAreas[target]),
        rows: [
          ...(personalAnchor === 'angle' || personalAnchor === 'lagna-lord'
            ? ['western-asc-mc']
            : []),
          ...(houseBased ? ['western-houses'] : []),
        ],
        evidence: [mover, target],
        contact: { mover, target },
      },
    );
  }
  for (const c of f.chapter) {
    const family = Object.keys(aspectFamilies).find((k) =>
      aspectFamilies[k].includes(c.aspect),
    );
    const pair =
      'western.transit-pairs.' + c.mover + '-' + c.target + '-' + family;
    contact(c.mover, c.target, c.aspect, c, [
      rules[pair] ? pair : 'western.transits.natal-contact-' + c.aspect,
    ]);
  }
  for (const s of f.series ?? [])
    for (const p of s.passes) {
      contact(s.mover, s.target, s.aspect, p, s.ruleIds);
      for (const t of p.peakUtc)
        contact(s.mover, s.target, s.aspect, { ...p, exactUtc: t }, s.ruleIds);
    }
  for (const item of f.items.filter((i) => i.kind === 'contact')) {
    for (const o of item.occurrences)
      contact(
        item.mover,
        item.target,
        item.aspect,
        instant(Temporal.Instant.from(o.exactLocal).toString()),
        [item.readingId],
        o.areas,
        o.moonHouse !== null,
      );
    for (const w of item.windows ?? [])
      contact(
        item.mover,
        item.target,
        item.aspect,
        w,
        [item.readingId],
        item.areas,
      );
  }
  for (const line of f.lines) {
    if (
      !line.periods &&
      !f.items.some(
        (i) =>
          i.mover === line.mover &&
          i.target === line.target &&
          i.aspect === line.aspect,
      )
    ) {
      for (const o of line.occurrences)
        contact(
          line.mover,
          line.target,
          line.aspect,
          instant(Temporal.Instant.from(o.exactLocal).toString()),
          [line.readingId],
          o.areas,
          o.moonHouse !== null,
        );
    }
    if (line.aspect === 'return' && f.returnTheme)
      contact(
        line.mover,
        line.target,
        line.aspect,
        instant(f.returnTheme.exactUtc),
        [line.readingId, ...f.returnTheme.ruleIds],
      );
  }
  for (const i of f.items.filter((i) => i.kind === 'station')) {
    for (const o of i.occurrences)
      contact(
        i.mover,
        i.target,
        'station',
        instant(Temporal.Instant.from(o.exactLocal).toString()),
        [],
        o.areas,
        o.moonHouse !== null,
      );
    for (const w of i.windows ?? [])
      add('station', 'trigger', anchor(i.target), w, {
        areas: i.areas,
        rows: anchor(i.target) === 'angle' ? ['western-asc-mc'] : [],
        evidence: [i.mover, i.target],
      });
  }
  for (const l of f.lunations ?? [])
    contact(
      l.kind,
      l.target,
      'lunation-' + l.kind,
      instant(l.exactUtc),
      l.ruleIds,
    );
  return result;
}
// The caller supplies the requested UTC coverage because a numerology target is a civil date.
export function fromNumerology(
  { admin: f }: { admin: Pick<Num, 'system' | 'metrics'> },
  window: Window,
) {
  const { result, add } = collector('numerology', 'numerology', 'A');
  if (f.system !== 'pythagorean') return result;
  for (const cycle of ['year', 'month', 'day']) {
    const factor = 'personal-' + cycle,
      m = f.metrics[factor];
    if (m?.value == null) continue;
    const generic = 'numerology.pythagorean.' + factor,
      specific = generic + '-' + m.value;
    const reading = m.ruleIds.includes(specific) ? specific : generic;
    if (!m.ruleIds.includes(reading)) continue;
    add(factor, 'light', 'number', window, {
      direction: 'context',
      rows: ['numerology'],
      areas: numberAreas[m.value]?.life_areas ?? [],
      ids: [reading, ...m.ruleIds.filter((id) => id !== reading)],
    });
  }
  if (result.signals.length) result.tones.numerology = 'Steady';
  return result;
}

export function fromVedicNatalReadings(
  matches: readonly import('@bhava360/engine-vedic').NatalMatch[],
  window: Window,
  tier: string,
) {
  const { result, add } = collector('vedic', 'vedic-natal-readings', tier);
  for (const match of matches)
    add(
      match.factor,
      match.layer,
      match.factor === 'chapter-lord'
        ? 'dasha-lord'
        : match.factor === 'birth-star'
          ? 'janma-star'
          : match.factor === 'yoga'
            ? 'natal-graha'
            : 'lagna-lord',
      window,
      {
        ids: [match.ruleId],
        areas: match.lifeAreas,
        evidence: match.evidence,
        rows: match.factor === 'birth-star' ? [] : [
          match.factor === 'yoga' ? 'houses-from-lagna' : 'lagna-transits',
        ],
        tag: 'CLASSICAL',
      },
    );
  return result;
}
