import { localizedList, areaList } from '@bhava360/core';
import { Temporal } from '@js-temporal/polyfill';
import { fromVedicToday, fromVedicWeek } from './signals';
import type { PeriodKind, Signal, SystemTone } from './signals';
import {
  glossaryTerm,
  label,
  message,
  reading,
  type Locale,
} from './period-copy';

type System = Signal['system'];
type History = {
  messageKey: string;
  variant: number;
  localDate: string;
  text?: string;
};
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
  homeDayBudget?: 3;
  /** Home already displays the month above its single-sentence headline. */
  compactMonthHeadline?: boolean;
  /** Use public Home wording for personal alignments. */
  plainHomeCopy?: boolean;
  approvedReadingIds?: ReadonlySet<string>;
}
const systems = ['vedic', 'western', 'numerology'] as const;
const defaults = {
  rank: [
    'personal target',
    'layer',
    'personal anchor',
    'proximity',
    'identity',
  ],
  caps: {
    day: { vedic: 2, western: 2, numerology: 1 },
    week: { vedic: 3, western: 3, numerology: 3 },
    month: { vedic: 3, western: 3, numerology: 3 },
  },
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
  bestDays: 2,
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
  'slow-span',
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
    s.dayAnchor,
    s.contact,
  ]);
}
type Item = {
  s: Signal;
  at: Temporal.Instant;
  until: Temporal.Instant;
  id: string;
  areas: string[];
  distance: bigint;
};
type Line = { text: string };
type DatedLine = Line & { date: string; area?: string };

const personal = (target: string | undefined) =>
  !!target &&
  ['sun', 'moon', 'mercury', 'venus', 'mars', 'asc', 'mc'].includes(target);
const slow = (mover: string | undefined) =>
  !!mover &&
  ['saturn', 'jupiter', 'uranus', 'neptune', 'pluto'].includes(mover);
type SelectionInput = Pick<
  ComposePeriodInput,
  'localDate' | 'period' | 'timeZone' | 'tier' | 'signals'
>;
function selectItems(input: SelectionInput) {
  const { localDate, period, timeZone = 'UTC', tier } = input;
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
        s.lifeAreas.filter((k) => label('life-areas/catalog.yaml#' + k, 'en')),
      ),
    ].sort();
    items.push({
      s,
      at,
      until: exact ?? (Temporal.Instant.compare(b, end) > 0 ? end : b),
      id,
      areas,
      distance: delta < 0n ? -delta : delta,
    });
  }
  const eligible = items.filter(({ s }) => {
    if (s.system === 'numerology')
      return period === 'day'
        ? s.factor === 'personal-day'
        : s.factor !== 'personal-day';
    if (!s.contact) return true;
    if (['uranus', 'neptune', 'pluto'].includes(s.contact.target)) return false;
    if (period === 'day' && slow(s.contact.mover) && !s.window.exactUtc)
      return false;
    return true;
  });
  const layers: readonly string[] = defaults.layers[period];
  const rank = (a: Item, b: Item) =>
    Number(personal(b.s.contact?.target)) -
      Number(personal(a.s.contact?.target)) ||
    layers.indexOf(a.s.layer) - layers.indexOf(b.s.layer) ||
    defaults.anchorTiers[a.s.personalAnchor] -
      defaults.anchorTiers[b.s.personalAnchor] ||
    (a.distance < b.distance ? -1 : a.distance > b.distance ? 1 : 0) ||
    cmp(a.id, b.id);
  eligible.sort(rank);
  return { items, eligible, rank, date, first, today };
}
function dayDecision(eligible: Item[], vedic?: SystemTone) {
  const sunrise = eligible.find(
    (i) => i.s.factor === 'chandra' && i.s.dayAnchor,
  );
  const tara = eligible.find((i) => i.s.factor === 'tara' && i.s.dayAnchor);
  const source =
    sunrise ??
    eligible.find(
      (i) =>
        i.s.window.exactUtc &&
        (i.s.factor.startsWith('lunation-') ||
          ['jupiter', 'saturn'].includes(i.s.contact?.mover ?? '')),
    );
  const tone =
    vedic ??
    (source?.s.direction === 'support'
      ? 'Supportive'
      : source?.s.direction === 'caution'
        ? 'Take care'
        : 'Steady');
  const voter = eligible.find(
    (i) =>
      i.s.system === 'western' &&
      i.s.contact &&
      i.s.contact.mover !== 'moon' &&
      (i.s.factor.startsWith('lunation-') ||
        [
          'sextile',
          'trine',
          'square',
          'opposition',
          'conjunction',
          'return',
        ].includes(i.s.factor)) &&
      i.s.direction !== 'context',
  );
  const hard =
    sunrise?.s.evidence.includes('vedic.transits.chandrashtama-day') ||
    (tone === 'Take care' && tara?.s.evidence.at(-1) === '7');
  const opposed =
    (tone === 'Take care' && voter?.s.direction === 'support') ||
    (tone === 'Supportive' && voter?.s.direction === 'caution');
  return {
    tone: !hard && opposed ? ('Steady' as const) : tone,
    source,
    tara,
    decidingVoter: !hard && opposed ? voter : undefined,
  };
}
// Week assembly uses the same civil-day bounds, eligibility, rank and hard cautions as a standalone day.
export function combinedWeekSignals(
  facts: Parameters<typeof fromVedicWeek>[0],
  timeZone: string,
  westernForDay: (date: string) => readonly Signal[],
) {
  return fromVedicWeek(facts, (day) => {
    const vedic = fromVedicToday({
      convention: { tier: facts.convention.tier, anchorUtc: day.anchorUtc },
      segments: day.segments,
      dayTone: day.dayTone,
      bestTime: null,
      avoidWindows: [],
    });
    return overallDayTone(
      {
        localDate: day.date,
        timeZone,
        tier: vedic.tier,
        signals: [...vedic.signals, ...westernForDay(day.date)],
      },
      day.dayTone,
    );
  });
}
function overallDayTone(
  input: Omit<SelectionInput, 'period'>,
  vedic: SystemTone,
) {
  return dayDecision(selectItems({ ...input, period: 'day' }).eligible, vedic)
    .tone;
}
export function composePeriod(input: ComposePeriodInput) {
  const { localDate, period, personId, locale, tier, timeZone = 'UTC' } = input;
  const { items, eligible, rank, date, first, today } = selectItems(input);
  const decision =
    period === 'day' ? dayDecision(eligible, input.tones.vedic) : undefined;
  const care = decision?.tone === 'Take care';
  if (!['en', 'kn', 'hi'].includes(locale))
    throw new RangeError('Unsupported composer locale');
  const earliest = date.subtract({ days: defaults.historyDays }).toString();
  const history = input.history.filter(
    (h) => h.localDate >= earliest && h.localDate <= localDate,
  );
  const yesterday = date.subtract({ days: 1 }).toString();
  const priorLines = new Set(
    period === 'day'
      ? history
          .filter((h) => h.localDate === yesterday && h.text)
          .map((h) => h.text!)
      : [],
  );
  const repeated = (text: string) =>
    !!text &&
    (priorLines.has(text) ||
      [...priorLines].some((prior) => prior.endsWith(' ' + text)));
  function dailyVariant(base: string, count = 3) {
    const first = rotation(personId, localDate, base, history);
    const choices = Array.from(
      { length: count },
      (_, i) => ((first - 1 + i) % count) + 1,
    ).map((n) => {
      const key = base + '-' + n;
      return {
        key,
        text: message('modules/home/copy.yaml#messages/' + key, locale),
      };
    });
    return choices.find((c) => !repeated(c.text)) ?? choices[0];
  }
  const civil = (at: Temporal.Instant) =>
    at.toZonedDateTimeISO(timeZone).toPlainDate().toString();
  const formatDate = (iso: string) => {
    const date = Temporal.PlainDate.from(iso);
    const month = date.toLocaleString(locale, { month: 'long' }),
      day = date.day;
    return locale === 'hi' ? day + ' ' + month : month + ' ' + day;
  };
  const formatTime = (at: Temporal.Instant) => {
    const z = at.toZonedDateTimeISO(timeZone);
    const zone = ['Asia/Kolkata', 'Asia/Calcutta'].includes(timeZone)
      ? 'IST'
      : timeZone;
    const hour = z.hour;
    const clock = (hour % 12 || 12) + ':' + String(z.minute).padStart(2, '0');
    if (locale === 'en')
      return clock + ' ' + (hour < 12 ? 'AM' : 'PM') + ' ' + zone;
    const parts =
      locale === 'kn'
        ? ['ಬೆಳಿಗ್ಗೆ', 'ಮಧ್ಯಾಹ್ನ', 'ಸಂಜೆ', 'ರಾತ್ರಿ']
        : ['सुबह', 'दोपहर', 'शाम', 'रात'];
    const part = hour < 5 || hour >= 21 ? 3 : hour < 12 ? 0 : hour < 17 ? 1 : 2;
    return parts[part] + ' ' + clock + ' ' + zone;
  };
  const evidence: Record<string, Evidence> = {};
  const topics = eligible.filter((i) => !utility.has(i.s.factor));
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
  const copy = (key: string, slots: Record<string, string> = {}) =>
    message('modules/home/composer.yaml#messages/' + key, locale).replace(
      /\{(\w+)\}/g,
      (_, k: string) => {
        if (!Object.hasOwn(slots, k)) throw new Error('Missing copy slot ' + k);
        return slots[k];
      },
    );
  function line(
    path: string,
    key: string,
    rows: Item[],
    slots: Record<string, string> = {},
  ) {
    const variant = rotation(personId, localDate, key, history);
    return record(path, key, variant, rows, copy(key + '-' + variant, slots));
  }
  function areaAction(area: string) {
    const text = message(
      'life-areas/' + area + '/reading.yaml',
      locale,
    ).replace(/[.!।]+$/u, '');
    if (locale !== 'en') return text;
    const phrase = text.replace(/^You (?:can|may|might) /, '');
    return phrase.charAt(0).toLowerCase() + phrase.slice(1);
  }
  function name(point: string, genitive = false) {
    return (
      (locale === 'kn' &&
        genitive &&
        label(
          'modules/home/composer.yaml#planet-forms/' + point + '/genitive',
          locale,
        )) ||
      reading('western', 'western.labels.natal-point-' + point, locale)
    );
  }
  const allowed = (s: Signal) =>
    s.readingId?.startsWith(s.system + '.') &&
    input.approvedReadingIds?.has(s.readingId);
  const lunation = (i: Item) =>
    ['lunation-new', 'lunation-full'].includes(i.s.factor);
  function contactCopy(i: Item) {
    const c = i.s.contact;
    if (!c) return null;
    const target = name(c.target, lunation(i));
    if (!target) return null;
    if (lunation(i)) {
      if (!personal(c.target)) return null;
      const key =
        i.s.factor === 'lunation-new'
          ? 'lunation-personal'
          : 'lunation-personal-full';
      return {
        key,
        text: copy(key, { date: formatDate(civil(i.at)), target }),
      };
    }
    if (!allowed(i.s)) return null;
    const key = i.s.readingId!;
    if (key.startsWith('western.transits.natal-contact-')) {
      const mover = name(c.mover);
      return key === 'western.transits.natal-contact-square' &&
        period === 'month' &&
        mover
        ? {
            key: 'pair-fallback',
            text: copy('pair-fallback', { mover, target }),
          }
        : null;
    }
    const text = reading('western', key, locale);
    return text && !text.includes('{') ? { key, text } : null;
  }
  function body(i: Item) {
    if (i.s.system === 'western') {
      const pair = contactCopy(i);
      if (i !== decision?.decidingVoter || !i.s.contact || lunation(i))
        return pair;
      // A voter without an authored pair still has a public contact caption.
      // Only localized point labels and the observed aspect reach this line.
      const mover = name(i.s.contact.mover),
        target = name(i.s.contact.target, true);
      if (!mover || !target) return pair;
      const key = ['return', 'conjunction'].includes(i.s.factor)
        ? 'headline-contact'
        : i.s.direction === 'support'
          ? 'headline-contact-harmonious'
          : 'headline-contact-tension';
      // The date or time belongs to the headline only. Reuse its localized aspect clause.
      const template = message(
        'modules/home/composer.yaml#messages/' + key,
        locale,
      );
      const untimed = template.replace(/^\{when\}(?:,|:| पर)\s*/u, '');
      const text = untimed
        .replace('{mover}', mover)
        .replace('{target}', target)
        .replace('{pairText}', pair?.text ?? '')
        .trim();
      return { key: pair?.key ?? key, text };
    }
    if (
      i.s.factor === 'sunrise-activity' ||
      (i.s.factor === 'go-gently-day' &&
        i.s.evidence.at(-1)?.startsWith('easy-'))
    ) {
      const key = i.s.evidence.at(-1);
      if (
        !key ||
        (care && key.startsWith('good-')) ||
        !/^(good|easy)-(travel|starting-work|important-talk|family-visit|focused-work)$/.test(
          key,
        )
      )
        return null;
      return dailyVariant(key);
    }
    if (i === decision?.tara && care && i.s.direction === 'caution') {
      if (i.s.evidence.at(-1) === '7') {
        const key = 'star-caution-1';
        return {
          key,
          text: message('modules/home/copy.yaml#messages/' + key, locale),
        };
      }
      return dailyVariant('star-caution', 2);
    }
    if (!allowed(i.s)) return null;
    const key = i.s.readingId!;
    if (
      period === 'day' &&
      i.s.factor === 'chandra' &&
      i.s.evidence.includes('vedic.transits.chandrashtama-day')
    ) {
      const base = i.s.evidence.includes('chandra', 2)
        ? 'chandrashtama-relieved'
        : 'chandrashtama';
      return dailyVariant(base);
    }
    if (period === 'day' && i.s.factor === 'moon-over-natal') {
      const grahas = i.s.evidence.slice(i.s.evidence.indexOf(key) + 1);
      if (!grahas.length || grahas.includes('moon') || !i.areas.length) return null;
      const area = areaList(
        i.s.lifeAreas
          .filter((a) => i.areas.includes(a))
          .map((a) =>
            message(
              'modules/home/copy.yaml#messages/' +
                (input.plainHomeCopy && locale === 'hi' && a === 'money'
                  ? 'home-money-postposition'
                  : 'area-noun-' + a),
              locale,
            ),
          ),
        locale,
      );
      if (input.plainHomeCopy) {
        const key = 'home-anchor-headline-plain';
        return { key, text: copy(key, { area }) };
      }
      const names = grahas.map(
        (g) =>
          label(
            'modules/home/composer.yaml#planet-forms/' + g + '/nominative',
            locale,
          ) ??
          name(g) ??
          glossaryTerm(g, locale),
      );
      if (!names.every((v): v is string => !!v)) return null;
      const copyKey =
        i.areas.length === 1
          ? 'over-natal-graha-named'
          : 'over-natal-graha-areas';
      return {
        key: copyKey,
        text: message('modules/home/copy.yaml#messages/' + copyKey, locale)
          .replace('{planet}', localizedList(names, locale))
          .replace('{area}', area),
      };
    }
    const text = reading(i.s.system, key, locale);
    return text && !text.includes('{') ? { key, text } : null;
  }
  const representativeArea = (i: Item) =>
    i.s.readingId === 'vedic.transits.moon-moon-house-11' &&
    i.areas.includes('friends-gains')
      ? 'friends-gains'
      : i.areas[0];
  function priority(i: Item) {
    const s = i.s,
      c = s.contact;
    const exact =
      !!s.window.exactUtc &&
      personal(c?.target) &&
      !lunation(i) &&
      !!contactCopy(i);
    if (
      period === 'day' &&
      s.factor === 'chandra' &&
      s.dayAnchor &&
      s.evidence.includes('Take care') &&
      s.evidence.includes('vedic.transits.chandrashtama-day') &&
      body(i)
    )
      return -1;
    if (period === 'day')
      return exact
        ? 0
        : s.factor === 'chandra' && s.dayAnchor !== false
          ? 1
          : Infinity;
    if (period === 'week')
      return s.factor === 'go-gently-day' ? 0 : exact ? 1 : Infinity;
    if (['antar', 'antar-boundary'].includes(s.factor) && s.window.exactUtc)
      return 0;
    if (s.factor === 'moon-sign-ingress') return 1;
    if (exact && slow(c?.mover)) return 2;
    return lunation(i) && personal(c?.target) ? 3 : Infinity;
  }
  const headlineCandidates = eligible
    .map((i) => ({ i, priority: priority(i) }))
    .filter((c) => Number.isFinite(c.priority))
    .sort((a, b) => a.priority - b.priority || rank(a.i, b.i));
  const headArea = (i: Item) =>
    representativeArea(i) ??
    (i.s.contact
      ? topics.find(
          (t) =>
            t.s.contact?.target === i.s.contact?.target &&
            representativeArea(t),
        )?.areas[0]
      : undefined);
  const supportiveDates = new Set(
    eligible
      .filter(
        (i) => i.s.factor === 'day-tone' && i.s.evidence.includes('Supportive'),
      )
      .map((i) => civil(i.at)),
  );
  const recommended = eligible
    .filter(
      (i) =>
        i.s.factor === 'best-day' &&
        supportiveDates.has(civil(i.at)) &&
        representativeArea(i),
    )
    .sort((a, b) => Temporal.Instant.compare(a.at, b.at))
    .slice(0, defaults.bestDays);
  const bestDays = recommended.map((i) => civil(i.at));
  const sharedArea =
    recommended.length === 2 &&
    representativeArea(recommended[0]) === representativeArea(recommended[1]);
  const bestKey = sharedArea ? 'best-days-4' : 'best-day-area';
  const bestText = sharedArea
    ? copy(bestKey, {
        day1: formatDate(bestDays[0]),
        day2: formatDate(bestDays[1]),
        area: areaLabel(representativeArea(recommended[0])!),
      })
    : recommended
        .map((i) =>
          copy(bestKey, {
            day: formatDate(civil(i.at)),
            area: areaLabel(representativeArea(i)!),
          }),
        )
        .join(' ');
  let lead: Item | undefined,
    headline: Line | undefined,
    headlineArea: string | undefined;
  if (period === 'month') {
    // Background intervals split whenever either slow planet changes house.
    // Choose the longest shared interval, then its supportive placement.
    const spans = eligible
      .filter((i) => i.s.factor === 'slow-span' && allowed(i.s))
      .sort((a, b) => {
        const duration = (x: Item) =>
          x.until.epochNanoseconds - x.at.epochNanoseconds;
        return (
          Number(duration(b) - duration(a)) ||
          Number(b.s.direction === 'support') -
            Number(a.s.direction === 'support') ||
          Temporal.Instant.compare(a.at, b.at) ||
          cmp(a.id, b.id)
        );
      });
    const main = spans[0];
    if (main) {
      const after = eligible
        .filter(
          (i) =>
            i.s.factor === 'moon-sign-ingress' &&
            allowed(i.s) &&
            Temporal.Instant.compare(i.at, main.until) >= 0,
        )
        .sort((a, b) => Temporal.Instant.compare(a.at, b.at))[0];
      const clause = (i: Item) => {
        const sentence = body(i)?.text.match(/^[^.!?।]+[.!?।]?/u)?.[0];
        return sentence && locale === 'en' && !/^I\b/.test(sentence)
          ? sentence[0].toLowerCase() + sentence.slice(1)
          : sentence;
      };
      const mainReading = clause(main),
        nextReading = after && clause(after);
      if (mainReading) {
        const mover = after?.s.evidence.at(-1);
        const changedMover =
          nextReading && mover && mover !== main.s.evidence.at(-1)
            ? label(
                'modules/home/composer.yaml#planet-forms/' +
                  mover +
                  '/nominative',
                locale,
              )
            : undefined;
        const key = changedMover
          ? 'headline-month-slow-change'
          : nextReading
            ? 'headline-month-slow'
            : 'headline-month-span';
        const month = date.toLocaleString(locale, { month: 'long' });
        const compact = input.compactMonthHeadline && body(main);
        headline = compact
          ? record('headline', compact.key, 0, [main], compact.text)
          : record(
              'headline',
              key,
              0,
              after && nextReading ? [main, after] : [main],
              copy(key, {
                month,
                mainReading,
                ...(changedMover ? { mover: changedMover } : {}),
                ...(after && nextReading
                  ? { date: formatDate(civil(after.at)), nextReading }
                  : {}),
              }),
            );
        lead = main;
      }
    }
  }
  for (const { i } of headlineCandidates) {
    if (headline) break;
    const area = headArea(i);
    if (period === 'week' && !area) continue;
    const c = i.s.contact;
    const rows = [i];
    let key: string, text: string;
    if (priority(i) === -1) {
      ({ key, text } = body(i)!);
      const activity = topics.find(
        (t) =>
          t.s.factor === 'sunrise-activity' &&
          t.s.evidence.at(-1)?.startsWith('easy-'),
      );
      if (
        activity &&
        topics.some((t) => t.s.factor === 'tara' && t.s.dayAnchor)
      ) {
        const advice = body(activity);
        if (advice) {
          rows.push(activity);
          text += ' ' + advice.text;
        }
      }
    } else if (i.s.factor === 'chandra' && area) {
      const tara = topics.find(
        (t) =>
          t.s.factor === 'tara' && t.s.window.startUtc === i.s.window.startUtc,
      );
      key = 'headline-day';
      if (area === 'friends-gains') {
        const reflection = body(i);
        if (!reflection) continue;
        key = 'headline-moon-area';
        text = copy(key, { area: areaLabel(area), pairText: reflection.text });
      } else
        text = copy(key, { area: areaLabel(area), action: areaAction(area) });
      const moonReading = tara && body(i);
      // Attribute Tara only when its presence adds a sentence to the final headline.
      const addedMoonText = moonReading && !text.includes(moonReading.text);
      if (addedMoonText) text += ' ' + moonReading.text;
      if (repeated(text) || (moonReading && repeated(moonReading.text))) {
        const activity = topics.find((t) => t.s.factor === 'sunrise-activity');
        const alternative = activity && body(activity);
        const options = [
          ...(activity && alternative
            ? [{ item: activity, text: alternative.text }]
            : []),
          ...(care ? [{ item: i, text: dailyVariant('Take care').text }] : []),
          ...(body(i) ? [{ item: i, text: body(i)!.text }] : []),
        ];
        for (const option of options) {
          const replacement = copy('headline-moon-area', {
            area: areaLabel(area),
            pairText: option.text,
          });
          if (repeated(replacement) || repeated(option.text)) continue;
          key = 'headline-moon-area';
          text = replacement;
          if (option.item !== i) rows.push(option.item);
          break;
        }
      }
      if (tara && addedMoonText && key === 'headline-day') rows.push(tara);
    } else if (i.s.factor === 'go-gently-day') {
      key = 'go-gently-day-4';
      text = copy(key, { day: formatDate(civil(i.at)) });
      const companion = body(i);
      if (i.s.readingId === 'vedic.transits.moon-moon-house-11') {
        text += ' ' + copy('gentle-pace');
      } else if (companion) {
        if (companion.key.startsWith('easy-') && allowed(i.s)) {
          const readingText = reading('vedic', i.s.readingId!, locale);
          if (readingText) text += ' ' + readingText;
        }
        text += ' ' + companion.text;
      }
      if (
        recommended.length === 2 &&
        i.s.readingId !== 'vedic.transits.moon-moon-house-11'
      ) {
        rows.push(...recommended);
        text += ' ' + bestText;
      }
    } else if (lunation(i)) {
      const result = contactCopy(i);
      if (!result) continue;
      ({ key, text } = result);
    } else if (c && area) {
      const conjunction = i.s.factor === 'conjunction';
      const target = name(c.target, true),
        mover = name(c.mover, conjunction);
      const pair = contactCopy(i);
      if (!target || !mover || !pair) continue;
      key = conjunction
        ? 'headline-contact'
        : ['sextile', 'trine'].includes(i.s.factor)
          ? 'headline-contact-harmonious'
          : 'headline-contact-tension';
      const day = formatDate(civil(i.at)),
        time = formatTime(i.at);
      const when =
        period === 'day'
          ? time
          : locale === 'en'
            ? 'On ' + day + ' at ' + time
            : locale === 'hi'
              ? day + ' को ' + time
              : day + 'ರ ' + time.replace(/ (\S+)$/u, 'ಕ್ಕೆ ($1)');
      text = copy(key, {
        when,
        mover:
          locale === 'en' && ['sun', 'moon'].includes(c.mover)
            ? 'the ' + mover
            : mover,
        target,
        pairText: pair.text,
      });
    } else if (i.s.system === 'vedic' && i.s.window.exactUtc) {
      key = 'headline-boundary';
      text = copy(key + '-1', { date: formatDate(civil(i.at)) });
      const interpretation = body(i);
      if (interpretation)
        text += ' ' + interpretation.text.split(/(?<=[.!?।])\s/u)[0];
    } else continue;
    if (
      period === 'week' &&
      !topics.some((t) => {
        if (
          !t.areas.includes(area!) ||
          (i.s.contact &&
            t.s.contact?.mover === i.s.contact.mover &&
            t.s.contact?.target === i.s.contact.target &&
            t.s.factor === i.s.factor)
        )
          return false;
        const candidate = body(t);
        return candidate && !text.includes(candidate.text);
      })
    )
      continue;
    headline = record('headline', key, 0, rows, text);
    lead = i;
    headlineArea = area;
    break;
  }
  if (!headline && period === 'week') {
    const strongest = eligible
      .filter((i) => i.s.factor === 'day-tone' && representativeArea(i))
      .sort((a, b) => {
        const strength = (i: Item) =>
          i.s.direction === 'support' ? 0 : i.s.direction === 'caution' ? 2 : 1;
        return (
          strength(a) - strength(b) || Temporal.Instant.compare(a.at, b.at)
        );
      })[0];
    if (strongest) {
      lead = strongest;
      headline = record(
        'headline',
        'easiest-week-day',
        0,
        [strongest],
        copy('easiest-week-day', {
          day: formatDate(civil(strongest.at)),
          area: areaLabel(representativeArea(strongest)!),
        }),
      );
    }
  }
  headline ??= line('headline', 'quiet-' + period, []);
  const quiet = !lead;
  let toneValue: SystemTone = decision?.tone ?? input.tones.vedic ?? 'Steady';
  if (period === 'week') {
    const days = items.filter((i) => i.s.factor === 'day-tone');
    const counts = (['Supportive', 'Steady', 'Take care'] as const)
      .map((t) => ({
        t,
        n: days.filter((i) => i.s.evidence.includes(t)).length,
      }))
      .sort((a, b) => b.n - a.n);
    if (days.length)
      toneValue = counts[0].n > counts[1].n ? counts[0].t : 'Steady';
  }
  const tone = record(
    'tone',
    'tone/' + toneValue,
    0,
    period === 'week'
      ? items.filter((i) => i.s.factor === 'day-tone')
      : decision
        ? [
            decision.source,
            care && decision.tara?.s.direction === 'caution'
              ? decision.tara
              : undefined,
            decision.decidingVoter,
          ].filter((i): i is Item => !!i)
        : lead
          ? [lead]
          : [],
    label('tone/' + toneValue, locale)!,
  ).text;
  const shown = new Set([headline.text]);
  const highlights: DatedLine[] = [];
  const bySystem: Record<System, Line[]> = {
    vedic: [],
    western: [],
    numerology: [],
  };
  const budget = { ...defaults.caps[period] };
  if (period === 'day' && input.homeDayBudget)
    budget.vedic = input.homeDayBudget;
  if (lead) budget[lead.s.system]--;
  const tones: Partial<Record<System, string>> = {};
  for (const sys of systems) {
    const value = input.tones[sys];
    if (value)
      tones[sys] = record(
        'details.tones.' + sys,
        'tone/' + value,
        0,
        eligible.filter((i) => i.s.system === sys).slice(0, 1),
        label('tone/' + value, locale)!,
      ).text;
  }
  const contactIdentity = (s: Signal) =>
    s.contact && JSON.stringify([s.contact.mover, s.contact.target, s.factor]);
  const contactIds = new Set([lead && contactIdentity(lead.s)]);
  const source = decision?.source;
  const houseCaution =
    care &&
    source &&
    (source.s.direction === 'caution' ||
      source.s.evidence.includes('vedic.transits.chandrashtama-day')) &&
    body(source)
      ? source
      : undefined;
  const star =
    care && decision?.tara?.s.direction === 'caution'
      ? decision.tara
      : undefined;
  const easy =
    care &&
    topics.find(
      (i) =>
        i.s.factor === 'sunrise-activity' &&
        i.s.evidence.at(-1)?.startsWith('easy-'),
    );
  const requiredCaution = houseCaution ?? star ?? (easy || undefined);
  if (care && !requiredCaution) {
    const fallback = dailyVariant('Take care');
    bySystem.vedic.push(
      record(
        'bySystem.vedic.0',
        fallback.key,
        0,
        source ? [source] : [],
        fallback.text,
      ),
    );
    shown.add(fallback.text);
    budget.vedic--;
  }
  const required = (i: Item) =>
    i === requiredCaution || i === decision?.decidingVoter;
  const dayOrder = (i: Item) =>
    required(i) ||
    (i.s.factor === 'chandra' &&
      i.s.evidence.includes('vedic.transits.chandrashtama-day'))
      ? 0
      : i.s.factor === 'moon-over-natal'
        ? 1
        : i.s.factor === 'sunrise-activity'
          ? input.homeDayBudget
            ? 2
            : 3
          : input.homeDayBudget && !['chandra', 'tara'].includes(i.s.factor)
            ? 3
            : 2;
  const saturnPhase = (s: Signal) =>
    s.system === 'vedic' &&
    [
      'rising',
      'middle',
      'closing',
      'kantaka',
      'ashtama',
      'ardhashtama',
    ].includes(s.factor);
  const phases =
    period === 'month'
      ? topics.filter((i) => saturnPhase(i.s) && allowed(i.s))
      : [];
  const phase =
    phases.find(
      (i) =>
        civil(i.at) <= localDate &&
        Temporal.Instant.compare(i.until, today) > 0,
    ) ?? phases[0];
  const monthOrder = (s: Signal) =>
    phase?.s === s
      ? 0
      : s.factor === 'antar'
        ? 1
        : s.factor === 'pratyantar'
          ? 3
          : 2;
  const ordered =
    period === 'day'
      ? [...topics].sort((a, b) => dayOrder(a) - dayOrder(b) || rank(a, b))
      : period === 'month'
        ? [...topics].sort(
            (a, b) => monthOrder(a.s) - monthOrder(b.s) || rank(a, b),
          )
        : period === 'week' && headlineArea
          ? [...topics].sort(
              (a, b) =>
                Number(b.areas.includes(headlineArea)) -
                  Number(a.areas.includes(headlineArea)) || rank(a, b),
            )
          : topics;
  // Fill each system's available slots with fresh evidence first. A required
  // caution keeps its place even when it carries over from the previous day.
  const repeat = (i: Item) =>
    dayOrder(i) !== 0 && repeated(body(i)?.text ?? '');
  const candidates = priorLines.size
    ? [...ordered].sort((a, b) => Number(repeat(a)) - Number(repeat(b)))
    : ordered;

  for (const i of candidates) {
    const sys = i.s.system,
      result = body(i);
    if (
      (i === star && i !== requiredCaution) ||
      !budget[sys] ||
      !result ||
      shown.has(result.text) ||
      (sys !== 'numerology' &&
        dayOrder(i) !== 0 &&
        bySystem[sys].length > 0 &&
        repeated(result.text)) ||
      headline.text
        .toLocaleLowerCase(locale)
        .includes(result.text.toLocaleLowerCase(locale)) ||
      (i.s.readingId != null &&
        evidence.headline.sources.some((s) => s.readingId === i.s.readingId) &&
        period === 'month')
    )
      continue;
    const contact = contactIdentity(i.s);
    if (contact && contactIds.has(contact)) continue;
    if (contact) contactIds.add(contact);
    const matched =
      period === 'week' &&
      headlineArea &&
      i.areas.includes(headlineArea) &&
      !highlights.length;
    const highlightArea = matched
      ? headlineArea
      : period !== 'week' &&
          i.s.factor !== 'antar' &&
          !saturnPhase(i.s) &&
          bySystem[sys].length &&
          !highlights.length
        ? representativeArea(i)
        : undefined;
    const path = highlightArea
      ? 'highlights.' + highlights.length
      : 'bySystem.' + sys + '.' + bySystem[sys].length;
    const row = record(path, result.key, 0, [i], result.text);
    if (highlightArea)
      highlights.push({
        ...row,
        date: civil(i.at),
        area: areaLabel(highlightArea),
      });
    else bySystem[sys].push(row);
    shown.add(result.text);
    budget[sys]--;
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
          .map((i, n) => {
            const row = timed('avoid.' + n, i);
            const [, , kind, a, b] = i.s.evidence;
            if (kind?.split('+').includes('yama') && a && b)
              row.text +=
                ' ' +
                copy('avoid-inner', {
                  start: formatTime(Temporal.Instant.from(a)),
                  end: formatTime(Temporal.Instant.from(b)),
                });
            return row;
          })
      : [];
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

  const gentle =
    period === 'week'
      ? items.find((i) => i.s.factor === 'go-gently-day')
      : undefined;
  const bestDaysLine = bestText
    ? record('bestDays', bestKey, sharedArea ? 4 : 0, recommended, bestText)
    : null;
  for (const [n, day] of bestDays.entries())
    evidence['bestDays.' + n] = {
      messageKey: 'best-day',
      variant: 0,
      localDate,
      sources: sources(recommended.filter((i) => civil(i.at) === day)),
    };

  return {
    period,
    localDate,
    headline,
    tone,
    details: { tones },
    highlights,
    bySystem,
    quiet,
    bestTime: best ? timed('bestTime', best) : null,
    avoid,
    addBirthTime:
      tier === 'C' ? line('addBirthTime', 'add-birth-time', []) : null,
    aiLine: null,
    strip,
    bestDays,
    bestDaysLine:
      bestDaysLine && !headline.text.includes(bestDaysLine.text)
        ? bestDaysLine
        : null,
    goGentlyDay:
      gentle && lead !== gentle
        ? {
            date: civil(gentle.at),
            ...record(
              'goGentlyDay',
              'go-gently-day-4',
              4,
              [gentle],
              copy('go-gently-day-4', { day: formatDate(civil(gentle.at)) }),
            ),
          }
        : null,
    convention: { defaults },
    admin: {
      evidence,
      headlineArea,
      ranking: 'MODERN',
      signals: items
        .map((i) => i.s)
        .sort((a, b) => cmp(identity(a), identity(b))),
    },
  };
}
// Explicit product allowlist. Diagnostics and future admin fields stay on the server.
export function projectPeriod(r: ReturnType<typeof composePeriod>) {
  return {
    period: r.period,
    localDate: r.localDate,
    headline: r.headline,
    tone: r.tone,
    details: r.details,
    highlights: r.highlights,
    bestTime: r.bestTime,
    avoid: r.avoid,
    bySystem: r.bySystem,
    quiet: r.quiet,
    addBirthTime: r.addBirthTime,
    aiLine: r.aiLine,
    strip: r.strip,
    bestDays: r.bestDays,
    bestDaysLine: r.bestDaysLine,
    goGentlyDay: r.goGentlyDay,
  };
}
