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
