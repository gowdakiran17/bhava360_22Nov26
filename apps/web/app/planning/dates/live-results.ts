import { clockFormatter } from '@bhava360/i18n';
import type { Locale } from '@bhava360/i18n';
import type { DatesDTO } from '../../../../api/src/consumer/dates';

type Window = NonNullable<DatesDTO['feed']>['windows'][number];
type TimedWindow = Pick<Window, 'startLocal' | 'endLocal' | 'localized_tone' | 'user_text'>
  & Partial<Pick<Window, 'keepFree'>>;
export type ResultDay<T extends TimedWindow = Window> = { date: string; windows: T[] };

export function daytimeWindow({ startLocal, endLocal }: Pick<TimedWindow, 'startLocal' | 'endLocal'>) {
  return startLocal.slice(0, 10) === endLocal.slice(0, 10)
    && startLocal.slice(11, 19) >= '06:00:00' && endLocal.slice(11, 19) <= '18:00:00';
}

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
  const minutes = clockFormatter(locale, { timeZone });
  const format = minutes.format(start) === minutes.format(end)
    ? clockFormatter(locale, { timeZone, second: '2-digit' }) : minutes;
  return format.formatRange(start, end);
}

export const windowDuration = (window: TimedWindow) => Date.parse(window.endLocal) - Date.parse(window.startLocal);

export function preferredDateWindow(day: ResultDay, supportive: string) {
  return [...day.windows].sort((a, b) =>
    Number(b.localized_tone === supportive) - Number(a.localized_tone === supportive) ||
    Number(Boolean(b.why)) - Number(Boolean(a.why)) ||
    windowDuration(b) - windowDuration(a),
  )[0];
}

export function rankDates<T extends TimedWindow>(
  days: Iterable<ResultDay<T>>,
  supportive: string,
  takeCare: string,
  dayTone: (date: string) => string | undefined = () => undefined,
) {
  const compare = (a: T, b: T) =>
    Number(b.localized_tone === supportive) - Number(a.localized_tone === supportive) ||
    windowDuration(b) - windowDuration(a);
  return Array.from(days).flatMap(day => {
    const tone = dayTone(day.date);
    if (tone === takeCare) return [];
    const window = day.windows.filter(window => !window.keepFree && window.localized_tone !== takeCare).sort(compare)[0];
    return window ? [{ day, window, tone }] : [];
  }).sort((a, b) => Number(b.tone === supportive) - Number(a.tone === supportive) ||
    compare(a.window, b.window) || a.day.date.localeCompare(b.day.date));

}

export function dateTone(data: DatesDTO, date: string, copy: { supportive: string; steady: string; takeCare: string }) {
  const tone = data.feed && 'dayTones' in data.feed ? data.feed.dayTones?.[date] : undefined;
  return tone === 'Supportive' ? copy.supportive : tone === 'Steady' ? copy.steady : tone === 'Take care' ? copy.takeCare : undefined;
}
