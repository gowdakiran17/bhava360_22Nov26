import { homeWording } from './home-wording';
import { createHash } from 'node:crypto';
import { kbJson } from '@bhava360/core/kb-json';

export type Locale = 'en' | 'kn' | 'hi';
type Entry = { user_text?: string; term?: string; meaning?: string; label?: string };
const entries = kbJson<{ entries: Record<string, Entry> }>('public/catalog')
  .entries;
const messages = Object.fromEntries(
  ['en', 'kn', 'hi'].map((l) => [
    l,
    kbJson<{ messages: Record<string, string> }>('public/locales/' + l)
      .messages,
  ]),
) as Record<Locale, Record<string, string>>;
const readings = Object.fromEntries(
  ['vedic', 'western', 'numerology', 'vastu'].map((s) => [
    s,
    kbJson<{ readings: Record<string, Entry> }>('public/' + s).readings,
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
  const text = messages[locale][key];
  const prefix = 'modules/home/copy.yaml#messages/';
  return name.startsWith(prefix) ? homeWording(name.slice(prefix.length), locale, text) : text;
}
export function reading(system: string, id: string, locale: Locale) {
  const key = readings[system]?.[token(id)]?.user_text;
  return key ? messages[locale][key] : undefined;
}

function glossaryCopy(key: string | undefined, locale: Locale) {
  const text = key ? messages[locale][key] : undefined;
  return locale === 'hi'
    ? text?.replaceAll('शतभिषज्', 'शतभिषा').replaceAll('जन्मपत्री', 'कुंडली')
    : text;
}

export function glossaryTerm(point: string, locale: Locale) {
  const key = entries[token('glossary/entries/' + point + '.yaml')]?.term;
  return glossaryCopy(key, locale);
}

export function glossaryMeaning(point: string, locale: Locale) {
  const key = entries[token('glossary/entries/' + point + '.yaml')]?.meaning;
  return glossaryCopy(key, locale);
}
