import type { Locale } from './index';

// Native review pending for the Kannada and Hindi day-period labels.
const periods = {
  kn: ['ಬೆಳಿಗ್ಗೆ', 'ಮಧ್ಯಾಹ್ನ', 'ಸಂಜೆ', 'ರಾತ್ರಿ'],
  hi: ['सुबह', 'दोपहर', 'शाम', 'रात'],
} as const;

export function formatCivilClock(
  locale: Locale, hour: number, minute: string, second?: string, omitPeriod = false,
) {
  const time = [String(hour % 12 || 12), minute, second].filter(Boolean).join(':');
  if (locale === 'en') return omitPeriod ? time : time + (hour < 12 ? ' AM' : ' PM');
  const period = hour < 4 || hour >= 20 ? 3 : hour < 12 ? 0 : hour < 16 ? 1 : 2;
  return periods[locale][period] + ' ' + time;
}

type ClockOptions = Pick<Intl.DateTimeFormatOptions, 'timeZone' | 'second'>;

export function clockFormatter(locale: Locale, options: ClockOptions = {}) {
  const fields: Intl.DateTimeFormatOptions = {
    ...options, hour: 'numeric', minute: '2-digit', numberingSystem: 'latn',
  };
  const civil = new Intl.DateTimeFormat('en', { ...fields, hourCycle: 'h23' });
  const englishRange = locale === 'en'
    ? new Intl.DateTimeFormat('en', { ...fields, hourCycle: 'h12' }) : undefined;

  function format(instant: Date | number) {
    const parts = civil.formatToParts(instant);
    const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(entry => entry.type === type)?.value;
    return formatCivilClock(locale, Number(part('hour')), part('minute')!, part('second'));
  }

  return {
    format,
    formatRange(start: Date | number, end: Date | number) {
      if (englishRange) return englishRange.formatRange(start, end).replaceAll('\u202f', ' ');
      const first = format(start);
      const last = format(end);
      return first === last ? first : first + '–' + last;
    },
  };
}
