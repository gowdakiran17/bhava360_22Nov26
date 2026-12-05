import { chartDivisionCatalogue, type Locale } from '@bhava360/i18n';

const locales = { en: 'en-US', kn: 'kn-IN', hi: 'hi-IN' };

export function chartDate(locale: Locale, timeZone: string, value: string, options: Intl.DateTimeFormatOptions) {
  const civil = /^\d{4}-\d{2}(?:-\d{2})?$/.test(value);
  const formatter = new Intl.DateTimeFormat(locales[locale], { ...options, timeZone: civil ? 'UTC' : timeZone });
  const date = new Date(value);
  if (locale !== 'en') return formatter.format(date);
  const parts = formatter.formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(p => p.type === type)?.value;
  const day = ['weekday', 'day', 'month', 'year'].flatMap(type =>
    parts.filter(p => p.type === type).map(p => p.value)).join(' ');
  const clock = options.hour ? [part('hour') + ':' + part('minute'), part('dayPeriod')].filter(Boolean).join(' ') : '';
  return [day, clock].filter(Boolean).join(', ');
}

export function chartPosition(start: string, end: string, value: string) {
  const first = Date.parse(start);
  const ratio = (Date.parse(value) - first) / (Date.parse(end) - first);
  return Math.max(0, Math.min(1, ratio));
}

export function chartHref(path: string, locale: Locale, preserveLocale: boolean, date?: string, sample?: boolean) {
  const [pathname, hash] = path.split('#');
  const query = new URLSearchParams();
  if (preserveLocale) query.set('lang', locale);
  if (date && pathname.startsWith('/chart/')) query.set('date', date);
  if (sample && pathname.startsWith('/chart/')) query.set('sample', '1');
  return pathname + (query.size ? '?' + query : '') + (hash ? '#' + hash : '');
}

export function navamsaHelp(locale: Locale, rising: string | null | undefined, normal: string) {
  return rising ? normal.replace('{sign}', rising) : chartDivisionCatalogue(locale).chartNavamsaBirthTime;
}

export function chartCivilDate(instant: string, timeZone: string) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date(instant));
}
