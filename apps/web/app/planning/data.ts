import type { catalogue, Locale } from '@bhava360/i18n';
import type { PlannerDTO, PlannerPick } from '../../../api/src/consumer/planner';
import { timeRangeFormatter } from '../../lib/time-range';
import { steadyWindowLabel } from './date-quality';
import { fill } from '../home/chrome';

export type Copy = ReturnType<typeof catalogue>;
export const activities = [
  'plannerVehicle',
  'plannerWork',
  'plannerTravel',
  'plannerProperty',
  'plannerCeremony',
  'plannerHealth',
] as const;
export type Activity = (typeof activities)[number];
export type Tone = 'Supportive' | 'Steady' | 'Take care';
export const toneKeys = {
  Supportive: 'supportive',
  Steady: 'steady',
  'Take care': 'takeCare',
} as const;
export type Marker =
  | 'plannerNewMoon'
  | 'plannerFullMoon'
  | 'plannerSunChange';
export type Pick = {
  day: number;
  date?: string;
  calendar?: { startUtc: string; endUtc: string };
  title: string;
  text: string;
  windows: readonly string[];
};
export type Time = {
  title: string;
  time: string;
  note: string;
  kind: string;
};
export type Fact = readonly [label: string, value: string, note: string];
export type DayData = {
  title: string;
  profileId?: string;
  date?: string;
  calendar?: { startUtc: string; endUtc: string };
  tone: Tone | null;
  past?: boolean;
  reading: string | null;
  ai: boolean;
  fits: readonly Activity[];
  windows: readonly string[];
  generalWindows?: boolean;
  avoid: readonly Time[];
  panchangTitle: string;
  facts: readonly Fact[];
  question?: string;
};
export type PlannerData = {
  month?: string;
  detail: string;
  monthTitle: string;
  footer: string;
  currentDay: number;
  firstWeekday: number;
  tones: readonly ((typeof toneKeys)[Tone] | null)[];
  markers: Readonly<Partial<Record<number, Marker>>>;
  keys: string;
  picks: Partial<Record<Activity, readonly Pick[]>>;
  care: readonly { iso?: string; date: string; title: string; text: string }[];
  times: readonly Time[];
  lightTitle: string;
  lightNote: string;
  rise: string;
  set: string;
  reminder: string;
  datePart: (day: number, format: Intl.DateTimeFormatOptions) => string;
  day: (day: number, activity: Activity) => DayData | null;
};
type Live = PlannerDTO & { feed: NonNullable<PlannerDTO['feed']> };

export function livePlanner(
  data: Live,
  locale: Locale,
  c: Copy,
  dates: Partial<Record<Activity, PlannerPick[]>> = {},
  careDates: readonly string[] = [],
): PlannerData {
  const { feed, localDate, timeZone, city } = data;
  const month = localDate.slice(0, 7);
  const stamp = (day: number) =>
    new Date(month + '-' + String(day).padStart(2, '0') + 'T12:00:00Z');
  const datePart = (day: number, format: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
      ...format,
      timeZone: 'UTC',
    }).format(stamp(day));
  const clock = new Intl.DateTimeFormat(
    locale === 'en' ? 'en-IN' : locale,
    {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone,
    },
  );
  const time = (value: string | null) => {
    if (!value) return c.panNoTime;
    const parts = clock.formatToParts(new Date(value));
    return parts
      .map(({ type, value }) =>
        type === 'dayPeriod' && locale === 'en'
          ? value.toUpperCase()
          : value,
      )
      .join('');
  };
  const localizedRange = timeRangeFormatter(locale, data.timeZone);
  const range = (startUtc: string, endUtc: string) => localizedRange({ startUtc, endUtc });
  const dayNumber = (date: string) => Number(date.slice(-2));
  const avoid = feed.times.avoid.map(
    ({ kind, startUtc, endUtc, text }) => ({
      title:
        kind === 'rahu'
          ? c.plannerRahu
          : kind === 'yama'
            ? c.plannerYama
            : kind === 'gulika'
              ? c.plannerGulika
              : c.plannerAvoidTitle,
      time: range(startUtc, endUtc),
      note: kind === 'gulika'
        ? c.planGulikaRangeNote.replace('{time}', range(startUtc, endUtc))
        : text ?? { rahu: c.panRahuMeaning, yama: c.panYamaMeaning, combined: c.planCombinedNote }[kind],
      kind: 'care',
    }),
  );
  const { best, venus, abhijit } = feed.times;
  const exactAbhijit = best?.abhijit && abhijit &&
    best.startUtc === abhijit.startUtc && best.endUtc === abhijit.endUtc;
  const times = [
    {
      title: exactAbhijit ? c.panAbhijit : c.homeGoodTimes,
      time: best ? range(best.startUtc, best.endUtc) : c.panNoTime,
      note: best ? exactAbhijit ? c.panAbhijitMeaning : c.planBestNote : c.panNoSchedule,
      kind: 'good',
    },
    ...(abhijit && !exactAbhijit ? [{
      title: c.panAbhijit, time: range(abhijit.startUtc, abhijit.endUtc), note: c.panAbhijitMeaning, kind: 'good',
    }] : []),
    {
      title: c.homeGoodVenusHora,
      time: venus ? range(venus.startUtc, venus.endUtc) : c.panNoTime,
      note: venus ? c.planVenusNote : c.panNoSchedule,
      kind: 'leaf',
    },
    ...avoid.map((row) => ({
      ...row,
      title:
        row.title === c.plannerRahu
          ? c.plannerAvoidRahu
          : row.title === c.plannerYama
            ? c.plannerAlsoYama
            : row.title === c.plannerGulika
              ? c.plannerAlsoGulika
              : row.title,
      kind:
        row.title === c.plannerYama || row.title === c.plannerGulika
          ? 'routine'
          : 'care',
    })),
  ];
  const picks: PlannerData['picks'] = Object.fromEntries(
    Object.entries(dates).map(([activity, values]) => [
      activity,
      values.map(({ date, title, text, windows }) => ({
        date,
        day: dayNumber(date),
        title: title === c.steady ? steadyWindowLabel(c, Math.max(...windows.map(({ start, end }) =>
          Date.parse(end) - Date.parse(start)))) : title,
        text,
        calendar: windows[0] && { startUtc: new Date(windows[0].start).toISOString(), endUtc: new Date(windows[0].end).toISOString() },
        windows: windows.map(({ start, end }) => range(start, end)),
      })),
    ]),
  );
  const currentDay = dayNumber(localDate);
  const dateLabel = (day: number) =>
    datePart(day, { weekday: 'short', day: 'numeric', month: 'short' });
  const rise = time(feed.times.rise);
  const set = time(feed.times.set);
  const events = [
    ...feed.moonDays.map(({ date, phase }) => ({
      date,
      marker: (phase === 'new'
        ? 'plannerNewMoon'
        : 'plannerFullMoon') as Marker,
    })),
    ...feed.sunChanges.map((date) => ({
      date,
      marker: 'plannerSunChange' as const,
    })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const markers = Object.fromEntries(
    events.map(({ date, marker }) => [dayNumber(date), marker]),
  );
  const currentTone = feed.days[currentDay - 1]?.tone;
  const monthTitle = datePart(1, { month: 'long', year: 'numeric' });
  const toneNote = (tone: Tone | null | undefined) => tone === 'Supportive' ? c.planNoteSupportive
    : tone === 'Take care' ? c.planNoteCare : tone === 'Steady' ? c.planNoteSteady
    : feed.hasBirthTime === false ? c.planNoBirthTime : c.panNoData;
  return {
    detail:
      datePart(currentDay, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }) +
      ' · ' +
      city,
    month,
    monthTitle,
    footer: fill(c.plannerPlaceFooter, { place: city }),
    currentDay: (data.todayDate ?? localDate).startsWith(month) ? dayNumber(data.todayDate ?? localDate) : 0,
    firstWeekday: (stamp(1).getUTCDay() + 6) % 7,
    tones: feed.days.map(({ tone }) => (tone ? toneKeys[tone] : null)),
    markers,
    keys:
      events
        .map(
          ({ date, marker }) =>
            dateLabel(dayNumber(date)) + ' · ' + c[marker],
        )
        .join(' · ') || c.planNoKeyDates,
    picks,
    care: careDates
      .filter(date => date.startsWith(month))
      .slice(0, 5)
      .map(date => ({
        iso: date,
        date: dateLabel(dayNumber(date)),
        title: c.takeCare,
        text: c.planNoteCare,
      })),
    times,
    lightTitle:
      currentTone === 'Take care'
        ? c.plannerLightDay
        : currentTone
          ? c[toneKeys[currentTone]]
          : c.panNoData,
    lightNote: toneNote(currentTone),
    rise,
    set,
    reminder: c.panReminderDevice,
    datePart,
    day(day, activity) {
      const tone = feed.days[day - 1]?.tone ?? null;
      if (day < 1 || day > feed.days.length) return null;
      const today = day === currentDay;
      const date = stamp(day).toISOString().slice(0, 10);
      const past = date < (data.todayDate ?? localDate);
      const pick = picks[activity]?.find(pick => pick.date === date);
      const fits = activities.filter((key) =>
        picks[key]?.some((pick) => pick.date === date),
      );
      return {
        title: datePart(day, {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        }),
        tone,
        past,
        profileId: data.profileId,
        date,
        calendar: pick?.calendar ?? (today && best ? { startUtc: best.startUtc, endUtc: best.endUtc } : undefined),
        reading: past ? c.plannerDayPassed : (today && feed.reading) || toneNote(tone),
        ai: !past && today && Boolean(feed.aiLine),
        fits,
        generalWindows: !pick,
        windows:
          pick?.windows ?? (today ? [...new Set([best, abhijit, venus].flatMap(window => window ? [range(window.startUtc, window.endUtc)] : []))] : []),
        avoid: today ? avoid : [],
        panchangTitle: fill(c.plannerDayPanchang, { place: city }),
        facts: today
          ? [
              ...feed.limbs.map(
                ({ name, end }, i) =>
                  [
                    [c.homeTithi, c.homeNakshatra, c.homeYoga][i],
                    name ?? c.panNoTime,
                    name && end
                      ? fill(c.homeUntil, { date: time(end) })
                      : c.panNoTime,
                  ] as const,
              ),
              [
                c.chartSun,
                c.homeSunrise + ' ' + rise,
                c.homeSunset + ' ' + set,
              ],
            ]
          : [],
      };
    },
  };
}
