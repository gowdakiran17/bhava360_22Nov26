import { readFileSync } from 'node:fs';
import { method } from './method';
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
  return { readings, messages, labels };
}
let copy: ReturnType<typeof load> | undefined;
export function projectWestern(
  result: ReturnType<ReturnType<typeof createWesternEngine>['computeFacts']>,
  locale: Locale,
  approved: ReadonlySet<string>,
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
) {
  const ids: string[] = [];
  const kb = method();
  for (const contact of result.admin.contacts) {
    const exact = contact.passes.some((pass) => pass.exact.length > 0);
    if (!contact.inOrb && !exact) continue;
    const family = Object.keys(kb.families).find((f) =>
      kb.families[f].includes(contact.aspect),
    );
    const pair =
      'western.transit-pairs.' +
      contact.mover +
      '-' +
      contact.target +
      '-' +
      family;
    ids.push(
      kb.rules[pair]
        ? pair
        : 'western.transits.natal-contact-' + contact.aspect,
    );
    if (exact) ids.push('western.transits.exact-contact');
  }
  return projectTimedRules(ids, locale, approved);
}
function projectTimedRules(
  ids: string[],
  locale: Locale,
  approved: ReadonlySet<string>,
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
) {
  const ids = result.admin.contacts
    .filter((c) => c.inOrb || c.passes.some((p) => p.exact.length))
    .map((c) => 'western.progressions.secondary-contact-' + c.aspect);
  if (result.admin.moonPhase?.changes.length)
    ids.push('western.progressions.progressed-moon');
  return projectTimedRules(ids, locale, approved);
}

export function projectWesternSynastry(
  result: import('./synastry').SynastryResult,
  locale: Locale,
  approved: ReadonlySet<string>,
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
  return relationshipCopy(ids, locale);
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
  return relationshipCopy(ids, locale);
}

export function projectWesternPatterns(
  result: import('./patterns').PatternResult,
  locale: Locale,
  approved: ReadonlySet<string>,
) {
  const ids = [
    ...new Set(result.admin.patterns.map((p) => 'western.patterns.' + p.kind)),
  ].sort();
  return projectTimedRules(ids, locale, approved);
}
