import type { Locale } from '@bhava360/i18n';

const localePrefix = /^\u001e(en|kn|hi)\n/;

export function questionLocale(body: string, fallback: Locale = 'en'): Locale {
  if (/\p{Script=Kannada}/u.test(body)) return 'kn';
  if (/\p{Script=Devanagari}/u.test(body)) return 'hi';
  return fallback;
}

export function encodeAskMessage(body: string, locale: Locale) {
  return '\u001e' + locale + '\n' + body;
}

export function decodeAskMessage(body: string): { body: string; locale: Locale } {
  const prefix = localePrefix.exec(body);
  return prefix
    ? { body: body.slice(prefix[0].length), locale: prefix[1] as Locale }
    : { body, locale: questionLocale(body) };
}
