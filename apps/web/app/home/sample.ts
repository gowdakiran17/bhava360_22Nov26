import type { Locale } from '@bhava360/i18n';
export const profiles = ['Asha', 'Ravi', 'Meera', 'Kabir', 'Dev'].map(
  (name) => ({ id: name, name }),
);
export const periods = ['Today', 'Week', 'Month'] as const;
export type Period = (typeof periods)[number];
export const titles = {
  Today: 'homeToday',
  Week: 'homeWeek',
  Month: 'homeYourMonth',
} as const;
export const areas = [
  { key: 'Work', icon: 'work' },
  { key: 'Money', icon: 'money' },
  { key: 'Relationships', icon: 'love' },
] as const;
export const tones = {
  Today: ['Steady', 'Take care', 'Steady'],
  Week: ['Steady', 'Steady', 'Supportive'],
  Month: ['Supportive', 'Take care', 'Supportive'],
} as const;
export const week = [
  [30, 'Home', 'Steady'],
  [1, 'Routine', 'Take care'],
  [2, 'Plan', 'Steady'],
  [3, 'Light', 'Take care'],
  [4, 'Light', 'Take care'],
  [5, 'Errands', 'Supportive'],
  [6, 'Easy', 'Steady'],
] as const;
export const ahead = [
  [8, 'sampleAhead1', 'Take care'],
  [14, 'sampleAhead2', 'Supportive'],
  [15, 'sampleAhead3', 'Supportive'],
] as const;
export const dates = [
  [9, 'sampleMonthKey1', 'Supportive'],
  [14, 'sampleMonthKey2', 'Supportive'],
  [16, 'sampleMonthKey3', 'Steady'],
  [24, 'sampleMonthKey4', 'Steady'],
] as const;
export const day = {
  sunrise: 388,
  sunset: 1070,
  now: 580,
  windows: [
    ['homeBestAbhijit', 'sampleGoodAbhijit', 706, 752],
    ['homeGoodVenusHora', 'sampleGoodVenus', 956, 1013],
    ['homeAvoidRahuKaal', 'sampleGoodRahu', 814, 900],
  ],
} as const;
// Format fixture civil minutes directly. UTC is a formatting frame, not a conversion from IST.
export function clock(locale: Locale, minutes: number, omitPeriod = false) {
  const parts = new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : locale, {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'UTC',
  }).formatToParts(Date.UTC(2026, 11, 3, 0, minutes));
  return parts
    .filter((p) => !omitPeriod || p.type !== 'dayPeriod')
    .map((p) => p.value)
    .join('')
    .replaceAll('\u202f', ' ')
    .trim();
}
export function weekday(locale: Locale, date: number) {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    timeZone: 'UTC',
  }).format(Date.UTC(2026, date === 30 ? 10 : 11, date));
}
export function fill(template: string, params: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (match, key) => params[key] ?? match);
}
