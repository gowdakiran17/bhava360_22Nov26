import { Temporal } from '@js-temporal/polyfill';
import type { PeriodKind, Signal, SystemTone } from './signals';
import { label, message, reading, type Locale } from './period-copy';

type System = Signal['system'];
type History = { messageKey: string; variant: number; localDate: string };
export interface ComposePeriodInput {
  period: PeriodKind;
  localDate: string;
  personId: string;
  locale: Locale;
  signals: readonly Signal[];
  tones: Partial<Record<System, SystemTone>>;
  history: readonly History[];
  tier?: 'A' | 'B' | 'C';
  timeZone?: string;
  approvedReadingIds?: ReadonlySet<string>;
}
const systems = ['vedic', 'western', 'numerology'] as const;
const defaults = {
  leadSystem: 'vedic',
  rank: [
    'layer',
    'personal-anchor',
    'closeness',
    'agreement-count',
    'date',
    'id',
  ],
  layers: {
    day: ['trigger', 'daily', 'base', 'chapter', 'light'],
    week: ['base', 'trigger', 'chapter', 'daily', 'light'],
    month: ['base', 'chapter', 'trigger', 'daily', 'light'],
  },
  anchorTiers: {
    'dasha-lord': 0,
    'lagna-lord': 0,
    luminary: 0,
    angle: 0,
    'natal-graha': 1,
    'janma-star': 1,
    number: 2,
  },
  highlightCaps: { day: 3, week: 5, month: 4 },
  bestDays: 2,
  goGentlyDays: 1,
  monthAreas: 3,
  historyDays: 7,
  exhaustedVariants: 'least recently shown',
  defaultTimeZone: 'UTC',
  periodTitles: 'ui-owned',
} as const;
type Evidence = {
  messageKey: string;
  variant: number;
  localDate: string;
  sources: readonly Signal[];
};
const utility = new Set([
  'best-time',
  'avoid-window',
  'tomorrow-change',
  'tomorrow-tone',
  'day-tone',
  'best-day',
  'go-gently-day',
]);
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
function hash(text: string) {
  let h = 2166136261;
  for (const byte of new TextEncoder().encode(text))
    h = Math.imul(h ^ byte, 16777619);
  return h >>> 0;
}
function rotation(
  person: string,
  date: string,
  key: string,
  history: readonly History[],
) {
  const first = hash(JSON.stringify([person, date, key])) % 3;
  const order = [first, (first + 1) % 3, (first + 2) % 3].map((n) => n + 1);
  const last = new Map<number, string>();
  for (const h of history)
    if (h.messageKey === key && h.localDate > (last.get(h.variant) ?? ''))
      last.set(h.variant, h.localDate);
  return order.sort((a, b) => cmp(last.get(a) ?? '', last.get(b) ?? ''))[0];
}
function identity(s: Signal) {
  return JSON.stringify([
    s.system,
    s.factor,
    s.readingId,
    s.personalAnchor,
    s.direction,
    s.layer,
    s.needs.birthTime,
    s.window.startUtc,
    s.window.endUtc,
    s.window.exactUtc,
    s.lifeAreas,
    s.evidence,
    s.tag,
  ]);
}
function independent(a: Signal, b: Signal) {
  return a.system !== b.system && a.factor !== b.factor;
}
type Item = {
  s: Signal;
  at: Temporal.Instant;
  until: Temporal.Instant;
  id: string;
  areas: string[];
  distance: bigint;
  fresh: boolean;
};
type Line = { text: string };
type DatedLine = Line & { date: string; area?: string };

export function composePeriod(input: ComposePeriodInput) {
  const { localDate, period, personId, locale, tier, timeZone = 'UTC' } = input;
  const date = Temporal.PlainDate.from(localDate);
  const first =
    period === 'week'
      ? date.subtract({ days: date.dayOfWeek - 1 })
      : period === 'month'
        ? date.with({ day: 1 })
        : date;
  const next = first.add(
    period === 'week'
      ? { weeks: 1 }
      : period === 'month'
        ? { months: 1 }
        : { days: 1 },
  );
  const start = first.toZonedDateTime(timeZone).toInstant(),
    end = next.toZonedDateTime(timeZone).toInstant(),
    today = date.toZonedDateTime(timeZone).toInstant();
  if (!['en', 'kn', 'hi'].includes(locale))
    throw new RangeError('Unsupported composer locale');
  const yesterday = date.subtract({ days: 1 }).toString(),
    earliest = date.subtract({ days: defaults.historyDays }).toString();
  const history = input.history.filter(
    (h) => h.localDate >= earliest && h.localDate <= localDate,
  );
  const civil = (at: Temporal.Instant) =>
    at.toZonedDateTimeISO(timeZone).toPlainDate().toString();
  const formatDate = (iso: string) =>
    Temporal.PlainDate.from(iso).toLocaleString(locale, {
      day: 'numeric',
      month: 'short',
    });
  const formatTime = (at: Temporal.Instant) =>
    at.toZonedDateTimeISO(timeZone).toLocaleString(locale, {
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
    });
  const evidence: Record<string, Evidence> = {};
  const items: Item[] = [];
  const seen = new Set<string>();
  for (const s of input.signals) {
    if (tier === 'C' && s.needs.birthTime) continue;
    const a = Temporal.Instant.from(s.window.startUtc),
      b = Temporal.Instant.from(s.window.endUtc);
    const exact = s.window.exactUtc
      ? Temporal.Instant.from(s.window.exactUtc)
      : null;
    if (
      exact
        ? Temporal.Instant.compare(exact, start) < 0 ||
          Temporal.Instant.compare(exact, end) >= 0
        : Temporal.Instant.compare(a, end) >= 0 ||
          Temporal.Instant.compare(b, start) <= 0 ||
          Temporal.Instant.compare(a, b) >= 0
    )
      continue;
    const id = identity(s);
    if (seen.has(id)) continue;
    seen.add(id);
    const at = exact ?? (Temporal.Instant.compare(a, start) < 0 ? start : a);
    const delta = at.epochNanoseconds - today.epochNanoseconds;
    const areas = [
      ...new Set(
        s.lifeAreas.filter((k) =>
          label('life-areas/catalog.yaml#' + k, locale),
        ),
      ),
    ].sort();
    items.push({
      s,
      at,
      until: exact ?? (Temporal.Instant.compare(b, end) > 0 ? end : b),
      id,
      areas,
      distance: delta < 0n ? -delta : delta,
      fresh:
        Temporal.Instant.compare(exact ?? a, today) >= 0 &&
        !history.some(
          (h) => h.localDate === yesterday && h.messageKey === s.readingId,
        ),
    });
  }
  const topics = items.filter((i) => !utility.has(i.s.factor));
  const groups = new Map<string, Item[]>();
  for (const i of topics)
    for (const area of i.areas) {
      const g = groups.get(area) ?? [];
      g.push(i);
      groups.set(area, g);
    }
  // Repeated daily segments of one factor supply one independent testimony.
  const areaFactors = new Map<string, Signal[]>();
  const disagreements = new Set<string>(),
    agreements = new Set<string>();
  for (const [area, group] of groups) {
    const unique = new Map(
      group.map(({ s }) => [
        JSON.stringify([s.system, s.factor, s.direction]),
        s,
      ]),
    );
    const factors = [...unique.values()];
    areaFactors.set(area, factors);
    if (
      factors.some((s) => s.direction === 'support') &&
      factors.some((s) => s.direction === 'caution')
    )
      disagreements.add(area);
    else if (factors.some((a) => factors.some((b) => independent(a, b))))
      agreements.add(area);
  }
  const supportCount = new Map(
    topics.map((i) => {
      const corroborating = new Set<System>();
      for (const area of i.areas)
        for (const other of areaFactors.get(area)!) {
          if (
            independent(i.s, other) &&
            (other.direction === i.s.direction ||
              other.direction === 'context' ||
              i.s.direction === 'context')
          )
            corroborating.add(other.system);
        }
      return [i, corroborating.size] as const;
    }),
  );
  const layers: readonly string[] = defaults.layers[period];
  function rank(a: Item, b: Item) {
    return (
      layers.indexOf(a.s.layer) - layers.indexOf(b.s.layer) ||
      defaults.anchorTiers[a.s.personalAnchor] -
        defaults.anchorTiers[b.s.personalAnchor] ||
      (a.distance < b.distance ? -1 : a.distance > b.distance ? 1 : 0) ||
      (supportCount.get(b) ?? 0) - (supportCount.get(a) ?? 0) ||
      Temporal.Instant.compare(a.at, b.at) ||
      cmp(a.id, b.id)
    );
  }
  items.sort(rank);
  topics.sort(rank);
  for (const g of groups.values()) g.sort(rank);
  const areaOrder = [...groups.keys()].sort(
    (a, b) => rank(groups.get(a)![0], groups.get(b)![0]) || cmp(a, b),
  );
  const areaLabel = (a: string) =>
    label('life-areas/catalog.yaml#' + a, locale)!;
  const sources = (rows: Item[]) => rows.map((i) => i.s);
  function record(
    path: string,
    key: string,
    variant: number,
    rows: Item[],
    text: string,
  ): Line {
    evidence[path] = {
      messageKey: key,
      variant,
      localDate,
      sources: sources(rows),
    };
    return { text };
  }
  function line(
    path: string,
    key: string,
    rows: Item[],
    slots: Record<string, string> = {},
    home = false,
  ) {
    // A quiet day can recur every day. Its three primary variants share a
    // reserve of six public routine/pace suggestions for a full seven-day rotation.
    let stockKey = key;
    if (
      key === 'quiet-day' &&
      new Set(history.filter((h) => h.messageKey === key).map((h) => h.variant))
        .size >= 3
    ) {
      stockKey =
        ['Steady', 'Take care'].find(
          (k) =>
            new Set(
              history
                .filter((h) => h.messageKey === 'routine/' + k)
                .map((h) => h.variant),
            ).size < 3,
        ) ?? key;
      if (stockKey !== key) key = 'routine/' + stockKey;
    }
    const variant = home ? 0 : rotation(personId, localDate, key, history);
    const name =
      'modules/home/' +
      (home || stockKey !== key ? 'copy' : 'composer') +
      '.yaml#messages/' +
      stockKey +
      (home ? '' : '-' + variant);
    const text = message(name, locale).replace(/\{(\w+)\}/g, (_, k: string) => {
      if (!Object.hasOwn(slots, k)) throw new Error('Missing copy slot ' + k);
      return slots[k];
    });
    return record(path, key, variant, rows, text);
  }
  function areaLine(path: string, area: string, key: string) {
    const group = groups.get(area)!;
    const rendered = line(path, key, group, { area: areaLabel(area) });
    if (key !== 'gentle-conflict') return rendered;
    const tones: Partial<Record<System, string>> = {};
    for (const system of systems) {
      const tone = input.tones[system];
      if (tone && group.some((i) => i.s.system === system))
        tones[system] = label('tone/' + tone, locale);
    }
    return { ...rendered, tones };
  }
  const boundary = (i: Item) =>
    ['maha-boundary', 'antar-boundary'].includes(i.s.factor);
  const priorChapter = history
    .filter(
      (h) => h.messageKey === 'chapter-background' && h.localDate > earliest,
    )
    .sort((a, b) => cmp(b.localDate, a.localDate))[0];
  function single(path: string, i: Item) {
    if (period === 'day' && priorChapter && i.s.layer === 'chapter')
      return line(path, 'headline-continuity', [i]);
    const s = i.s;
    if (boundary(i))
      return line(path, 'headline-boundary', [i], {
        date: formatDate(civil(i.at)),
      });
    if (i.areas.includes('health'))
      return line(path, 'Steady-2', [i], {}, true); // Routine and pace only in wellbeing copy.
    if (
      s.system === 'western' &&
      ['lunation-new', 'lunation-full'].includes(s.factor)
    ) {
      const target = s.evidence.at(-1);
      const name =
        target &&
        reading('western', 'western.labels.natal-point-' + target, locale);
      if (name) return line(path, s.factor, [i], { target: name });
    }
    if (
      s.readingId &&
      s.readingId.startsWith(s.system + '.') &&
      input.approvedReadingIds?.has(s.readingId)
    ) {
      const text = reading(s.system, s.readingId, locale);
      if (text && !text.includes('{'))
        return record(path, s.readingId, 0, [i], text);
    }
    if (s.layer === 'light') {
      const area = i.areas.find((a) =>
        groups.get(a)?.some((j) => j.s.system !== 'numerology'),
      );
      if (area) return areaLine(path, area, 'numerology-support');
    }
    return line(
      path,
      s.layer === 'trigger' ? 'headline-change' : 'headline-continuity',
      [i],
    );
  }
  const leaders = topics
    .filter((i) => i.s.system !== 'numerology')
    .sort(
      (a, b) =>
        (period === 'week' ? Number(boundary(b)) - Number(boundary(a)) : 0) ||
        systems.indexOf(a.s.system) - systems.indexOf(b.s.system) ||
        (period === 'day' ? Number(b.fresh) - Number(a.fresh) : 0) ||
        rank(a, b),
    );
  const agreement = areaOrder.find((a) => agreements.has(a));
  const opposing = areaOrder.find((a) => disagreements.has(a));
  const lead = leaders[0];
  const quiet = !lead;
  const headline = agreement
    ? areaLine('headline', agreement, 'agreement')
    : !lead
      ? line('headline', 'quiet-' + period, [])
      : opposing && lead.areas.includes(opposing) && !boundary(lead)
        ? areaLine('headline', opposing, 'gentle-conflict')
        : single('headline', lead);
  const tones: Partial<Record<System, string>> = {};
  for (const system of systems) {
    const tone = input.tones[system];
    if (tone) {
      const text = label('tone/' + tone, locale);
      if (text) {
        tones[system] = text;
        record(
          'tones.' + system,
          'tone/' + tone,
          0,
          topics.filter((i) => i.s.system === system),
          text,
        );
      }
    }
  }
  const highlights: DatedLine[] = [];
  const used = new Set<string>();
  const highlightOrder = topics
    .slice()
    .sort(
      (a, b) =>
        Number(b.areas.some((k) => disagreements.has(k))) -
          Number(a.areas.some((k) => disagreements.has(k))) || rank(a, b),
    );
  for (const i of highlightOrder) {
    const a =
      i.areas.find((k) => !used.has(k) && disagreements.has(k)) ??
      i.areas.find((k) => !used.has(k));
    if (period === 'day' && !a) continue;
    if (a) used.add(a);
    const path = 'highlights.' + highlights.length;
    const row =
      a && disagreements.has(a)
        ? areaLine(path, a, 'gentle-conflict')
        : a && agreements.has(a)
          ? areaLine(path, a, 'agreement')
          : single(path, i);
    const date = civil(i.at),
      area = a ? areaLabel(a) : undefined;
    if (
      highlights.some(
        (h) => h.date === date && h.text === row.text && h.area === area,
      )
    ) {
      delete evidence[path];
      continue;
    }
    highlights.push({ ...row, date, ...(area ? { area } : {}) });
    if (highlights.length === defaults.highlightCaps[period]) break;
  }
  const bySystem: Record<System, Line[]> = {
    vedic: [],
    western: [],
    numerology: [],
  };
  for (const system of systems) {
    const paths = new Map<string, string>();
    for (const i of topics.filter((i) => i.s.system === system)) {
      const path = 'bySystem.' + system + '.' + bySystem[system].length;
      const rendered = single(path, i),
        prior = paths.get(rendered.text);
      if (prior) {
        evidence[prior].sources = [
          ...new Set([...evidence[prior].sources, ...evidence[path].sources]),
        ];
        delete evidence[path];
      } else {
        bySystem[system].push(rendered);
        paths.set(rendered.text, path);
      }
    }
  }
  const timed = (path: string, i: Item) => ({
    ...line(path, i.s.factor, [i], {
      start: formatTime(i.at),
      end: formatTime(i.until),
    }),
    startUtc: i.at.toString(),
    endUtc: i.until.toString(),
  });
  const best =
    period === 'day'
      ? items.find((i) => i.s.factor === 'best-time')
      : undefined;
  const avoid =
    period === 'day'
      ? items
          .filter((i) => i.s.factor === 'avoid-window')
          .sort((a, b) => Temporal.Instant.compare(a.at, b.at))
          .map((i, n) => timed('avoid.' + n, i))
      : [];
  const tomorrow =
    period === 'day'
      ? items.find(
          (i) =>
            i.s.factor === 'tomorrow-change' || i.s.factor === 'tomorrow-tone',
        )
      : undefined;
  const chapters = topics.filter((i) => i.s.layer === 'chapter');
  const chapter = chapters.length
    ? {
        line:
          period === 'day' && priorChapter
            ? null
            : line('chapter', 'chapter-background', chapters),
        referenceDate:
          period === 'day' && priorChapter ? priorChapter.localDate : null,
        dates:
          period === 'month'
            ? chapters.map((i) => ({
                start: civil(i.at),
                end: civil(
                  i.until.epochNanoseconds > i.at.epochNanoseconds
                    ? i.until.subtract({ nanoseconds: 1 })
                    : i.at,
                ),
              }))
            : [],
      }
    : null;
  if (chapter && !chapter.line)
    evidence.chapter = {
      messageKey: 'chapter-reference',
      variant: 0,
      localDate,
      sources: sources(chapters),
    };
  const strip =
    period === 'week'
      ? Array.from({ length: 7 }, (_, offset) => {
          const day = first.add({ days: offset }).toString(),
            entry = items.find(
              (i) => i.s.factor === 'day-tone' && civil(i.at) === day,
            );
          const tone = entry?.s.evidence.find((x) =>
            ['Supportive', 'Steady', 'Take care'].includes(x),
          );
          const text = tone && label('tone/' + tone, locale);
          return {
            date: day,
            tone:
              text && entry
                ? record('strip.' + offset, 'tone/' + tone, 0, [entry], text)
                    .text
                : null,
          };
        })
      : [];
  const recommended = items.filter((i) => i.s.factor === 'best-day');
  const bestDays =
    period === 'week'
      ? [...new Set(recommended.map((i) => civil(i.at)))].slice(
          0,
          defaults.bestDays,
        )
      : [];
  const gentle =
    period === 'week'
      ? items.find((i) => i.s.factor === 'go-gently-day')
      : undefined;
  const bestArea = recommended.find((i) => i.areas.length)?.areas[0];
  const bestDaysLine =
    bestDays.length === 2 && bestArea
      ? line(
          'bestDays',
          'best-days',
          recommended.filter((i) => bestDays.includes(civil(i.at))),
          {
            day1: formatDate(bestDays[0]),
            day2: formatDate(bestDays[1]),
            area: areaLabel(bestArea),
          },
        )
      : null;
  for (const [n, day] of bestDays.entries())
    evidence['bestDays.' + n] = {
      messageKey: 'best-day',
      variant: 0,
      localDate,
      sources: sources(recommended.filter((i) => civil(i.at) === day)),
    };

  const monthAreas =
    period === 'month'
      ? areaOrder.slice(0, defaults.monthAreas).map((a, n) => ({
          area: areaLabel(a),
          ...areaLine(
            'areas.' + n,
            a,
            disagreements.has(a) ? 'gentle-conflict' : 'month-area',
          ),
        }))
      : [];
  return {
    period,
    localDate,
    headline,
    tones,
    highlights,
    bestTime: best ? timed('bestTime', best) : null,
    avoid,
    chapter,
    bySystem,
    quiet,
    addBirthTime:
      tier === 'C' ? line('addBirthTime', 'add-birth-time', []) : null,
    aiLine: null,
    tomorrow: tomorrow
      ? line('tomorrow', tomorrow.s.factor, [tomorrow], {}, true)
      : null,
    strip,
    bestDays,
    bestDaysLine,
    goGentlyDay: gentle
      ? {
          date: civil(gentle.at),
          ...line('goGentlyDay', 'go-gently-day', [gentle], {
            day: formatDate(civil(gentle.at)),
          }),
        }
      : null,

    areas: monthAreas,
    convention: { defaults },
    admin: { evidence },
  };
}
// Explicit product allowlist. Diagnostics and future admin fields stay on the server.
export function projectPeriod(r: ReturnType<typeof composePeriod>) {
  return {
    period: r.period,
    localDate: r.localDate,
    headline: r.headline,
    tones: r.tones,
    highlights: r.highlights,
    bestTime: r.bestTime,
    avoid: r.avoid,
    chapter: r.chapter,
    bySystem: r.bySystem,
    quiet: r.quiet,
    addBirthTime: r.addBirthTime,
    aiLine: r.aiLine,
    tomorrow: r.tomorrow,
    strip: r.strip,
    bestDays: r.bestDays,
    bestDaysLine: r.bestDaysLine,
    goGentlyDay: r.goGentlyDay,
    areas: r.areas,
  };
}
