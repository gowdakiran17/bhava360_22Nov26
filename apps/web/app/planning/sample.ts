import { sampleClock } from '../../lib/time-range';
import type { Locale } from '@bhava360/i18n';
import { activities, type Copy, type PlannerData } from './data';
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
    Record<
      number,
      'plannerNewMoon' | 'plannerFullMoon' | 'plannerSunChange'
    >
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

export function samplePlanner(c: Copy, locale: Locale): PlannerData {
  const clock = (value: string) => sampleClock(locale, value);
  return {
    detail: c.sampleHeroDate,
    monthTitle: c.sampleMonthSubtitle,
    footer: c.plannerFooter,
    currentDay: 3,
    firstWeekday: 1,
    tones,
    markers,
    keys: c.plannerKeys,
    picks: {
      plannerVehicle: bestDates.map(({ day, title, text, windows }) => ({
        day,
        title: c[title],
        text: c[text],
        windows: windows.map(clock),
      })),
    },
    care: careDates.map(([date, title, text]) => ({
      date: c[date],
      title: c[title],
      text: c[text],
    })),
    times: todayTimes.map(([title, time, note, kind]) => ({
      title: c[title],
      time: clock(time),
      note: c[note],
      kind,
    })),
    lightTitle: c.plannerLightDay,
    lightNote: c.plannerLightNote,
    rise: clock('6:27 AM'),
    set: clock('5:52 PM'),
    reminder: c.plannerAddMineText,
    datePart: (day, format) => datePart(locale, day, format),
    day: (day) =>
      day === 14
        ? {
            title: c.plannerDay,
            tone: 'Supportive',
            reading: c.plannerReading,
            ai: true,
            fits: activities.slice(0, 5),
            windows: bestDates[0].windows.map(clock),
            avoid: dayAvoid.map(([key, time]) => ({
              title: c[key],
              time: clock(time),
              note: c.plannerNotIdeal,
              kind: 'care',
            })),
            panchangTitle: c.plannerPanchang,
            facts: [
              [c.homeTithi, c.plannerTithi, c.plannerTithiEnds],
              [c.homeNakshatra, c.plannerStar, c.plannerStarEnds],
              [c.homeYoga, c.plannerYoga, c.plannerYogaEnds],
              [c.chartSun, c.plannerRises, c.plannerSets],
            ],
            question: c.plannerQ1,
          }
        : null,
  };
}
