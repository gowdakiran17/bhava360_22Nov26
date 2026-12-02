import type { catalogue, Locale } from '@bhava360/i18n';
export type Copy = ReturnType<typeof catalogue>;
export const activities = [
  'plannerVehicle',
  'plannerWork',
  'plannerTravel',
  'plannerProperty',
  'plannerCeremony',
  'plannerHealth',
] as const;
export const bestDates = [
  {
    day: 14,
    title: 'plannerD14Title',
    text: 'plannerD14Text',
    windows: ['6:33–7:30 AM', '12:14–1:11 PM', '3:05–4:02 PM'],
  },
  {
    day: 23,
    title: 'plannerD23Title',
    text: 'plannerD23Text',
    windows: ['2:12–3:09 PM', '4:06–5:03 PM'],
  },
  {
    day: 25,
    title: 'plannerD25Title',
    text: 'plannerD25Text',
    windows: ['6:39–7:35 AM', '1:16–3:10 PM', '5:04–6:01 PM'],
  },
] as const;
export const careDates = [
  ['plannerCare1Date', 'plannerCare1', 'plannerCare1Text'],
  ['plannerCare2Date', 'plannerCare2', 'plannerCare2Text'],
  ['plannerCare3Date', 'plannerCare3', 'plannerCare3Text'],
  ['plannerCare4Date', 'plannerCare4', 'plannerCare4Text'],
  ['plannerCare5Date', 'plannerCare1', 'plannerCare5Text'],
] as const;
export const todayTimes = [
  ['homeBestAbhijit', '11:46 AM–12:32 PM', 'sampleGoodAbhijit', 'good'],
  ['homeGoodVenusHora', '3:57–4:55 PM', 'plannerVenusNote', 'leaf'],
  ['plannerAvoidRahu', '1:35–3:00 PM', 'plannerNotIdeal', 'care'],
  ['plannerAlsoYama', '6:27–7:53 AM', 'plannerRoutine', 'routine'],
  ['plannerAlsoGulika', '9:18–10:44 AM', 'plannerRoutine', 'routine'],
] as const;
export const dayAvoid = [
  ['plannerRahu', '7:58–9:24 AM'],
  ['plannerYama', '10:49 AM–12:14 PM'],
  ['plannerGulika', '1:39–3:05 PM'],
] as const;
// Approved December fixture. The first two cells are past dates.
export const tones = [
  null,
  null,
  'takeCare',
  'takeCare',
  'supportive',
  'steady',
  'steady',
  'takeCare',
  'supportive',
  'steady',
  'supportive',
  'steady',
  'steady',
  'supportive',
  'supportive',
  'steady',
  'steady',
  'takeCare',
  'steady',
  'steady',
  'supportive',
  'supportive',
  'supportive',
  'steady',
  'supportive',
  'takeCare',
  'steady',
  'steady',
  'supportive',
  'takeCare',
  'takeCare',
] as const;
export const markers: Readonly<
  Partial<
    Record<number, 'plannerNewMoon' | 'plannerFullMoon' | 'plannerSunChange'>
  >
> = { 9: 'plannerNewMoon', 16: 'plannerSunChange', 24: 'plannerFullMoon' };
export function datePart(
  locale: Locale,
  day: number,
  format: Intl.DateTimeFormatOptions,
) {
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
    ...format,
    timeZone: 'UTC',
  }).format(Date.UTC(2026, 11, day));
}
