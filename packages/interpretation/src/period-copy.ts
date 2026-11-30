import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

export type Locale = 'en' | 'kn' | 'hi';
type Entry = { user_text?: string; term?: string; label?: string };
function bundle<T>(name: string): T {
  return JSON.parse(
    readFileSync(
      new URL(
        '../../../kb/dist-json/public/' + name + '.json',
        import.meta.url,
      ),
      'utf8',
    ),
  );
}
const entries = bundle<{ entries: Record<string, Entry> }>('catalog').entries;
const messages = Object.fromEntries(
  ['en', 'kn', 'hi'].map((l) => [
    l,
    bundle<{ messages: Record<string, string> }>('locales/' + l).messages,
  ]),
) as Record<Locale, Record<string, string>>;
const readings = Object.fromEntries(
  ['vedic', 'western', 'numerology'].map((s) => [
    s,
    bundle<{ readings: Record<string, Entry> }>(s).readings,
  ]),
) as Record<string, Record<string, Entry>>;
function token(name: string) {
  return 'p_' + createHash('sha256').update(name).digest('hex').slice(0, 24);
}
export function label(name: string, locale: Locale) {
  const key = entries[token(name)]?.label;
  return key ? messages[locale][key] : undefined;
}
export function message(name: string, locale: Locale) {
  const key = entries[token(name)]?.user_text;
  if (!key || !messages[locale][key])
    throw new RangeError('Missing period copy: ' + name);
  return messages[locale][key];
}
export function reading(system: string, id: string, locale: Locale) {
  const key = readings[system]?.[token(id)]?.user_text;
  return key ? messages[locale][key] : undefined;
}

export function glossaryTerm(point: string, locale: Locale) {
  const key = entries[token('glossary/entries/' + point + '.yaml')]?.term;
  return key ? messages[locale][key] : undefined;
}
