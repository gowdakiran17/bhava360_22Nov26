import { sampleClock } from '../../../lib/time-range';
import type { Locale, catalogue } from '@bhava360/i18n';

export type Copy = ReturnType<typeof catalogue>;
export type OpenSheet = (title: string) => void;

export const asha = {
  id: 'Asha',
  name: 'Asha',
  birthDate: '1999-01-20',
  birthTime: '2:00 PM',
  birthPlace: 'Bengaluru',
  date: '2026-12-03',
  sunrise: '6:27 AM',
  sunset: '5:52 PM',
  moonset: '1:44 PM',
  moonrise: '2:20 AM',
  tithiStart: '10:53 PM',
  tithiEnd: '11:04 PM',
} as const;

export const profiles = [
  asha,
  ...['Ravi', 'Meera', 'Kabir', 'Dev'].map((name) => ({ id: name, name })),
];

export const week = [
  ['Mo', 30, 'steady'],
  ['Tu', 1, 'takeCare'],
  ['We', 2, 'steady'],
  ['Th', 3, 'takeCare'],
  ['Fr', 4, 'takeCare'],
  ['Sa', 5, 'supportive'],
  ['Su', 6, 'steady'],
] as const;

export const goodWindows = [
  ['Brahma', '4:46–5:37 AM', 'panBrahmaText', 'earlier'],
  ['Abhijit', '11:46 AM–12:32 PM', 'panAbhijitText', 'good'],
  ['Amrit', '4:08–5:48 AM', 'panAmritText', 'early'],
] as const;

export const quietWindows = [
  ['Rahu', '1:35–3:00 PM', 'panRahuText', 'quiet'],
  ['Yama', '6:27–7:53 AM', 'panRoutineTime', 'quiet'],
  ['Gulika', '9:18–10:44 AM', 'panRoutineTime', 'quiet'],
  ['Durmuhurta', '10:15–11:01 AM', 'panDurmuhurtaText', 'quiet'],
] as const;

export const festivals = [
  ['Ekadashi', 'panFri', 4],
  ['Amavasya', 'panTue', 8],
  ['Vivah', 'panMon', 14],
] as const;

export function sampleDisplay(c: Copy, locale: Locale = 'en'): import('./display').Display {
  const dates = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'];
  const rows = (windows: typeof goodWindows | typeof quietWindows) => windows.map(([name, time, text, tone]) =>
    ({ label: c[`pan${name}`], time: sampleClock(locale, time), text: c[text], tone, earlier: tone === 'earlier' }));
  return {
    copy: c, date: asha.date, sample: true, ai: true, partDay: c.panTh, tithiGlyph: '10',
    times: [sampleClock(locale, asha.sunrise), sampleClock(locale, asha.sunset), sampleClock(locale, asha.moonset), sampleClock(locale, asha.moonrise)],
    moonriseDay: c.panFri,
    tithiTimes: [sampleClock(locale, asha.tithiStart), sampleClock(locale, asha.tithiEnd)],
    tithiDates: [c.panWeDate, c.panThDate],
    week: week.map(([key, day, tone], index) => ({ date: dates[index], short: c[`pan${key}`], day: String(day), label: c[`pan${key}Date`], tone })),
    festivals: festivals.map(([id, day, date]) => ({ id, day: c[day], date: String(date), title: c[`pan${id}`], text: c[`pan${id}Text`], fast: id === 'Ekadashi' })),
    good: rows(goodWindows), quiet: rows(quietWindows),
  };
}
