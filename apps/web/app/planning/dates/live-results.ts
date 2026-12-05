import type { Locale } from '@bhava360/i18n';
import type { DatesDTO } from '../../../../api/src/consumer/dates';

type Window = NonNullable<DatesDTO['feed']>['windows'][number];
type TimedWindow = Pick<Window, 'startLocal' | 'endLocal' | 'localized_tone' | 'user_text'>;
export type ResultDay<T extends TimedWindow = Window> = { date: string; windows: T[] };

export function groupDates<T extends TimedWindow>(windows: T[]) {
  const groups = new Map<string, Map<string, ResultDay<T>>>();
  for (const window of windows) {
    const date = window.startLocal.slice(0, 10);
    const month = date.slice(0, 7);
    if (!groups.has(month)) groups.set(month, new Map());
    const days = groups.get(month)!;
    if (!days.has(date)) days.set(date, { date, windows: [] });
    const windows = days.get(date)!.windows;
    const previous = windows.at(-1);
    if (previous?.endLocal === window.startLocal && previous.localized_tone === window.localized_tone
      && previous.user_text === window.user_text) {
      previous.endLocal = window.endLocal;
    } else {
      windows.push({ ...window });
    }
  }
  return groups;
}

export function windowTime(window: TimedWindow, locale: Locale, timeZone: string) {
  const start = new Date(window.startLocal);
  const end = new Date(window.endLocal);
  const options = { timeZone, hour: 'numeric', minute: '2-digit' } as const;
  const minutes = new Intl.DateTimeFormat(locale, options);
  const format = minutes.format(start) === minutes.format(end)
    ? new Intl.DateTimeFormat(locale, { ...options, second: '2-digit' }) : minutes;
  return format.formatRange(start, end);
}
