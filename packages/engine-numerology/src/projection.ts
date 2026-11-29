import { readFileSync } from 'node:fs';
import { catalogue } from './catalogue';
import type { numerology } from './index';

type Locale = 'en' | 'kn' | 'hi';
function copyBundle(file: string) {
  return JSON.parse(
    readFileSync(
      new URL(
        '../../../kb/dist-json/public/' + file + '.json',
        import.meta.url,
      ),
      'utf8',
    ),
  );
}
function loadCopy() {
  const readings = copyBundle('numerology').readings as Record<
    string,
    { user_text: string }
  >;
  const messages: Record<Locale, Record<string, string>> = {
    en: copyBundle('locales/en').messages,
    kn: copyBundle('locales/kn').messages,
    hi: copyBundle('locales/hi').messages,
  };
  const toneKey = Object.keys(messages.en).find(
    (key) => messages.en[key] === 'Steady',
  );
  if (!toneKey) throw new Error('Missing localized tone');
  return { readings, messages, toneKey };
}
let cache: ReturnType<typeof loadCopy> | undefined;
export function projectNumerology(
  result: ReturnType<typeof numerology.computeFacts>,
  locale: Locale,
  approved: ReadonlySet<string>,
) {
  const { system, convention, metrics, debt } = result.admin;
  if (
    !['en', 'kn', 'hi'].includes(locale) ||
    convention.lifePathMethod === 'full-digit-sum'
  )
    return null;
  const ids = new Set(Object.values(metrics).flatMap((m) => m.ruleIds));
  for (const hit of debt)
    ids.add('numerology.pythagorean.karmic-debt-' + hit.value);
  const { readings, messages, toneKey } = (cache ??= loadCopy());
  const words = new Set<string>();
  for (const id of ids) {
    if (!id.startsWith('numerology.' + system + '.') || !approved.has(id))
      continue;
    const entry = catalogue().rules[id];
    const text = messages[locale][readings[entry?.public_key]?.user_text];
    if (text) words.add(text);
  }
  return words.size
    ? { localized_tone: messages[locale][toneKey], user_text: [...words] }
    : null;
}
