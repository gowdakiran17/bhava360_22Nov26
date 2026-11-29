import { readFileSync } from 'node:fs';
import {
  headlineTone,
  rankLines,
  type SelectionLine,
} from './horoscope-selection';
import { namesForDisplay } from './synastry';
import { method, transitReading } from './method';
import type { createWesternEngine } from './index';
type Locale = 'en' | 'kn' | 'hi';
function load() {
  const bundle = (file: string) =>
    JSON.parse(
      readFileSync(
        new URL(
          '../../../kb/dist-json/public/' + file + '.json',
          import.meta.url,
        ),
        'utf8',
      ),
    );
  const readings = bundle('western').readings as Record<
    string,
    { user_text: string }
  >;
  const messages: Record<Locale, Record<string, string>> = {
    en: bundle('locales/en').messages,
    kn: bundle('locales/kn').messages,
    hi: bundle('locales/hi').messages,
  };
  const labels = new Map(
    Object.entries(messages.en)
      .filter(([, v]) => ['Supportive', 'Steady', 'Take care'].includes(v))
      .map(([id, v]) => [v, id]),
  );
  const pointKeys = new Map(
    Object.entries(messages.en).map(([key, text]) => [text, key]),
  );
  return { readings, messages, labels, pointKeys };
}
let copy: ReturnType<typeof load> | undefined;
type LabelCopy = (id: string, locale: Locale) => string | undefined;
function publicLabel(id: string, locale: Locale) {
  const rule = method().rules[id];
  if (!rule) return undefined;
  const { readings, messages } = (copy ??= load());
  return messages[locale]?.[readings[rule.public_key]?.user_text];
}
function chartLabels(
  unknown: boolean,
  fallback: boolean,
  locale: Locale,
  approved: ReadonlySet<string>,
  resolve: LabelCopy,
) {
  const ids = [
    ...(unknown ? ['western.labels.birth-time-not-known'] : []),
    ...(fallback ? ['western.labels.whole-sign-used'] : []),
  ];
  return ids
    .filter((id) => approved.has(id))
    .map((id) => resolve(id, locale))
    .filter((s): s is string => !!s);
}
export function projectWestern(
  result: ReturnType<ReturnType<typeof createWesternEngine>['computeFacts']>,
  locale: Locale,
  approved: ReadonlySet<string>,
  labelCopy: LabelCopy = publicLabel,
) {
  if (!['en', 'kn', 'hi'].includes(locale)) return null;
  const { admin } = result,
    k = method(),
    { readings, messages, labels } = (copy ??= load());
  const words = new Set<string>(),
    directions = new Set<string>();
  function add(id: string, family?: string) {
    const rule = k.rules[id];
    if (!rule || !approved.has(id)) return;
    const text = messages[locale][readings[rule.public_key]?.user_text];
    if (text) {
      words.add(text);
      if (family === 'harmonious' || family === 'tension')
        directions.add(family);
    }
  }
  const outer = new Set(['uranus', 'neptune', 'pluto']);
  for (const [body, p] of Object.entries(admin.positions)) {
    if (p.sign && !outer.has(body)) add('western.natal.' + body + '-' + p.sign);
    if (p.house) add('western.natal.' + body + '-house-' + p.house);
  }
  if (admin.asc) add('western.natal.ascendant-' + admin.asc.sign);
  for (const hit of admin.aspects) {
    if (outer.has(hit.a) && outer.has(hit.b)) continue;
    const family = Object.keys(k.families).find((f) =>
      k.families[f].includes(hit.aspect),
    );
    if (family)
      add('western.natal-pairs.' + hit.a + '-' + hit.b + '-' + family, family);
    else add('western.aspects.' + hit.aspect);
  }
  for (const label of chartLabels(
    !!admin.convention.timeLabel,
    !!admin.convention.houses.labelKey,
    locale,
    approved,
    labelCopy,
  ))
    words.add(label);
  const tone =
    directions.size !== 1
      ? 'Steady'
      : directions.has('harmonious')
        ? 'Supportive'
        : 'Take care';
  const key = labels.get(tone);
  return words.size && key
    ? { localized_tone: messages[locale][key], user_text: [...words] }
    : null;
}

export function projectWesternTransits(
  result: import('./transits').TransitResult,
  locale: Locale,
  approved: ReadonlySet<string>,
  labelCopy: LabelCopy = publicLabel,
) {
  const ids: string[] = [];
  for (const contact of result.admin.contacts) {
    const exact = contact.passes.some((pass) => pass.exact.length > 0);
    if (!contact.inOrb && !exact) continue;
    ids.push(
      transitReading(contact.mover, contact.target, contact.aspect).readingId,
    );
    if (exact) ids.push('western.transits.exact-contact');
  }
  return projectTimedRules(
    ids,
    locale,
    approved,
    chartLabels(
      !!result.admin.convention.timeLabel,
      !!result.admin.convention.houses.labelKey,
      locale,
      approved,
      labelCopy,
    ),
  );
}
function projectTimedRules(
  ids: string[],
  locale: Locale,
  approved: ReadonlySet<string>,
  contextLabels: string[],
) {
  if (!['en', 'kn', 'hi'].includes(locale)) return null;
  const kb = method(),
    { readings, messages, labels } = (copy ??= load());
  const words = new Set<string>(),
    votes = new Set<string>();
  function add(id: string) {
    const rule = kb.rules[id];
    if (!rule || !approved.has(id)) return;
    const text = messages[locale][readings[rule.public_key]?.user_text];
    if (!text) return;
    words.add(text);
    const direction = rule.rule.evidence.direction;
    if (direction === 'support' || direction === 'caution')
      votes.add(direction);
  }
  for (const id of ids) add(id);
  for (const label of contextLabels) words.add(label);
  const tone =
    votes.size !== 1
      ? 'Steady'
      : votes.has('support')
        ? 'Supportive'
        : 'Take care';
  return words.size
    ? {
        localized_tone: messages[locale][labels.get(tone)!],
        user_text: [...words],
      }
    : null;
}

export function projectWesternProgressions(
  result: import('./progressions').ProgressionResult,
  locale: Locale,
  approved: ReadonlySet<string>,
  labelCopy: LabelCopy = publicLabel,
) {
  const ids = result.admin.contacts
    .filter((c) => c.inOrb || c.passes.some((p) => p.exact.length))
    .map((c) => 'western.progressions.secondary-contact-' + c.aspect);
  if (result.admin.moonPhase?.changes.length)
    ids.push('western.progressions.progressed-moon');
  return projectTimedRules(
    ids,
    locale,
    approved,
    chartLabels(
      !!result.admin.convention.timeLabel,
      !!result.admin.convention.houses.labelKey,
      locale,
      approved,
      labelCopy,
    ),
  );
}

export function projectWesternSynastry(
  result: import('./synastry').SynastryResult,
  locale: Locale,
  approved: ReadonlySet<string>,
  labelCopy: LabelCopy = publicLabel,
) {
  const kb = method();
  const ids = new Set<string>();
  for (const { a, b, aspect } of result.admin.contacts) {
    const family = Object.keys(kb.families).find((f) =>
      kb.families[f].includes(aspect),
    );
    const candidates = family
      ? [
          'western.synastry-pairs.' + a + '-' + b + '-' + family,
          'western.synastry-pairs.' + b + '-' + a + '-' + family,
        ]
      : [];
    const id =
      candidates.find((id) => kb.rules[id]) ??
      'western.synastry.two-chart-contact';
    if (approved.has(id)) ids.add(id);
  }
  const view = relationshipCopy(ids, locale);
  const { a, b } = result.admin.charts;
  const labels = chartLabels(
    !!result.admin.convention.timeLabel,
    !!(a.houses.labelKey || b.houses.labelKey),
    locale,
    approved,
    labelCopy,
  );
  const names = namesForDisplay(result);
  const id = 'western.labels.synastry-pair';
  const template = approved.has(id) && labelCopy(id, locale);
  if (template && names?.a && names?.b) {
    const { messages, pointKeys } = (copy ??= load());
    const planet = (p: string) => {
      const english =
        p === 'asc'
          ? 'rising'
          : p === 'mc'
            ? 'Midheaven'
            : p[0].toUpperCase() + p.slice(1);
      const key = pointKeys.get(english);
      return key && messages[locale][key];
    };
    for (const { owner } of result.admin.contacts) {
      const aPlanet = planet(owner.a),
        bPlanet = planet(owner.b);
      if (!aPlanet || !bPlanet) continue;
      const fields: Record<string, string> = {
        a_name: names.a,
        b_name: names.b,
        a_planet: aPlanet,
        b_planet: bPlanet,
      };
      labels.push(
        template.replace(
          /\{(a_name|b_name|a_planet|b_planet)\}/g,
          (_, k: string) => fields[k],
        ),
      );
    }
  }
  return { user_text: [...new Set([...view.user_text, ...labels])] };
}

function relationshipCopy(ids: Set<string>, locale: Locale) {
  const kb = method();
  const { readings, messages } = (copy ??= load());
  const words = new Set<string>();
  for (const id of [...ids].sort()) {
    const text =
      messages[locale]?.[readings[kb.rules[id]?.public_key]?.user_text];
    if (text) words.add(text);
  }
  return { user_text: [...words] };
}

export function projectWesternComposite(
  result: import('./composite').CompositeResult,
  locale: Locale,
  approved: ReadonlySet<string>,
  labelCopy: LabelCopy = publicLabel,
) {
  const ids = new Set<string>();
  if (result.admin.points.length) {
    if (approved.has('western.composite.midpoint'))
      ids.add('western.composite.midpoint');
    if (
      result.admin.convention.r3Enabled &&
      approved.has('western.r3-readings.composite')
    )
      ids.add('western.r3-readings.composite');
  }
  const view = relationshipCopy(ids, locale);
  const { a, b } = result.admin.charts;
  const labels = chartLabels(
    !!result.admin.convention.timeLabel,
    !!(a.houses.labelKey || b.houses.labelKey),
    locale,
    approved,
    labelCopy,
  );
  return { user_text: [...new Set([...view.user_text, ...labels])] };
}

export function projectWesternPatterns(
  result: import('./patterns').PatternResult,
  locale: Locale,
  approved: ReadonlySet<string>,
  labelCopy: LabelCopy = publicLabel,
) {
  const ids = [
    ...new Set(result.admin.patterns.map((p) => 'western.patterns.' + p.kind)),
  ].sort();
  return projectTimedRules(
    ids,
    locale,
    approved,
    chartLabels(
      !!result.admin.convention.timeLabel,
      !!result.admin.convention.houses.labelKey,
      locale,
      approved,
      labelCopy,
    ),
  );
}

export function projectWesternPoints(
  result: ReturnType<ReturnType<typeof createWesternEngine>['computeFacts']>,
  locale: Locale,
  approved: ReadonlySet<string>,
  { r3Enabled = false } = {},
) {
  const labels = method().displayLabels;
  const selected: string[] = [];
  const ids = {
    northNode: 'north-node',
    southNode: 'south-node',
    fortune: 'fortune',
    chiron: 'chiron',
  } as const;
  for (const key of Object.keys(ids) as (keyof typeof ids)[]) {
    const point = result.admin.points[key],
      id = 'western.r3-readings.' + ids[key];
    if (point.status !== 'computed') {
      if (key === 'fortune') selected.push(labels.point_unavailable_fortune);
      if (key === 'chiron') selected.push(labels.point_unavailable_chiron);
      continue;
    }
    if (point.sign === null && point.house === null) continue;
    selected.push(labels.natal_point.replace('<point>', ids[key]));
    if (r3Enabled === true) selected.push(id);
  }
  return approvedWords(selected, locale, approved);
}

function approvedWords(
  ids: string[],
  locale: Locale,
  approved: ReadonlySet<string>,
) {
  const user_text: string[] = [];
  if (['en', 'kn', 'hi'].includes(locale)) {
    for (const id of ids) {
      if (!approved.has(id)) continue;
      const text = publicLabel(id, locale);
      if (text) user_text.push(text);
    }
  }
  return { user_text };
}
export function projectWesternReturns(
  result: import('./returns').WesternReturnResult,
  locale: Locale,
  approved: ReadonlySet<string>,
) {
  const ids = result.admin.returns.flatMap((r) =>
    r.body === 'sun'
      ? ['western.returns.solar-return', 'western.return-readings.sun-cycle']
      : ['western.return-readings.mars-cycle'],
  );
  if (result.admin.returnChart && !('houses' in result.admin.returnChart))
    ids.push(method().displayLabels.return_no_location);
  return approvedWords(ids, locale, approved);
}
export function projectWesternSolarArc(
  result: import('./solar-arc').SolarArcResult,
  locale: Locale,
  approved: ReadonlySet<string>,
  { r3Enabled = false } = {},
) {
  const ids =
    r3Enabled === true && result.admin.contacts.length
      ? ['western.solar-arc.directed-contact', 'western.r3-readings.solar-arc']
      : [];
  return approvedWords(ids, locale, approved);
}

export function projectWesternHoroscope(
  result: import('./horoscope').HoroscopeResult,
  locale: Locale,
  approved: ReadonlySet<string>,
) {
  const admin = result.admin;
  const kb = method(),
    label = kb.displayLabels;
  const text = (id: string) =>
    approved.has(id) ? publicLabel(id, locale) : undefined;
  function template(id: string, values: Record<string, string | undefined>) {
    const pattern = text(id);
    if (!pattern || Object.values(values).some((v) => !v)) return undefined;
    return pattern.replace(/\{(\w+)\}/g, (_, key: string) => values[key]!);
  }
  function caption(line: SelectionLine) {
    if (line.aspect === 'return') return undefined;
    return template(label.contact, {
      mover: text(label.mover[line.mover]),
      aspect: text(label.aspect_verb[line.aspect]),
      target: text(
        line.target === 'asc'
          ? label.asc_display
          : label.natal_point.replace('<point>', line.target),
      ),
    });
  }

  // Resolve approval before grouping and capping, so an unpublished headline does not hide a published alternative.
  const available = [...admin.lines, ...admin.alsoPassing].flatMap((line) => {
    if (line.aspect !== 'return' && !caption(line)) return [];
    if (text(line.readingId)) return [line];
    if (line.aspect === 'return') return [];
    const fallback = 'western.transits.natal-contact-' + line.aspect;
    return text(fallback) ? [{ ...line, readingId: fallback }] : [];
  });
  const selected = rankLines(available, admin.period, admin.chartRuler).lines;
  type PublicLine = {
    user_text: string;
    dates: string[];
    periods?: SelectionLine['periods'];
  };
  const lines: PublicLine[] = [];
  const seen = new Set<string>();
  const note = admin.convention.timeLabel
    ? text(label.unknown_time)
    : undefined;
  for (const line of selected) {
    const parts: (string | undefined)[] = [
      lines.length === 0 ? note : undefined,
      caption(line),
      text(line.readingId),
    ];
    if (admin.period === 'day') {
      for (const event of line.occurrences) {
        if (event.moonHouse)
          parts.push(
            template(label.transit_house, {
              mover: text(label.mover.moon),
              house: text(label.house[event.moonHouse]),
            }),
          );
        parts.push(
          template(label.exact_time, { time: event.exactLocal.slice(11, 16) }),
        );
      }
    }
    const fresh: string[] = [];
    for (const part of parts) {
      for (const sentence of part?.split(/(?<=[.!?।])\s+/) ?? []) {
        if (!seen.has(sentence)) {
          fresh.push(sentence);
          seen.add(sentence);
        }
      }
    }
    if (fresh.length)
      lines.push({
        user_text: fresh.join(' — '),
        dates: [...new Set(line.dates)].sort(),
        ...(line.periods
          ? {
              periods: line.periods.map(({ start, peaks, end }) => ({
                start,
                peaks: [...peaks],
                end,
              })),
            }
          : {}),
      });
  }
  if (!selected.length) {
    const message = [
      note,
      admin.withheld && !admin.lines.length
        ? text(label.empty_period)
        : undefined,
    ]
      .filter(Boolean)
      .join(' — ');
    if (message) lines.push({ dates: [admin.localDate], user_text: message });
    return { localized_tone: null, lines };
  }
  const { labels, messages } = (copy ??= load());
  return {
    localized_tone: messages[locale][labels.get(headlineTone(selected[0]))!],
    lines,
  };
}
