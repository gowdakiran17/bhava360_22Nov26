import { catalogue, type Locale } from '@bhava360/i18n';
import { askDateLabel } from './prefill';

const languageKey = { en: 'english', kn: 'kannada', hi: 'hindi' } as const;

export function savedLanguage(locale: Locale) {
  return catalogue(locale)[languageKey[locale]];
}

export function historyText(body: string, locale: Locale) {
  return body.replace(/\b\d{4}-\d{2}-\d{2}\b/g, date => {
    const parsed = new Date(date + 'T12:00:00Z');
    return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === date
      ? askDateLabel(locale, date) : date;
  });
}
