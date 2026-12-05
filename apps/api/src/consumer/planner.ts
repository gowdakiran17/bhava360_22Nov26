import { calendarDate, calendarWindow, gregorianDay } from '@bhava360/core';
import { createSwissEphemeris } from '@bhava360/ephemeris-swiss';
import {
  createVedicEngine,
  createVedicMonthEngine,
  createVedicTodayEngine,
  projectMuhurta,
  projectVedicTodayWindows,
} from '@bhava360/engine-vedic';
import type { Locale } from '@bhava360/i18n';
import { glossaryTerm, label } from '@bhava360/interpretation';
import type { PhrasingPort } from '@bhava360/ai';
import type { HomeProfile } from './home';
import { buildPanchang } from './panchang';
import { invalid } from './common';

const activities = {
  plannerVehicle: 'vehicle-purchase',
  plannerWork: 'starting-work',
  plannerTravel: 'travel',
  plannerProperty: 'property-registration',
  plannerCeremony: 'puja',
} as const;

async function engines() {
  const port = await createSwissEphemeris();
  return {
    vedic: createVedicEngine(port),
    today: createVedicTodayEngine(port),
    month: createVedicMonthEngine(port),
  };
}

let runtime: ReturnType<typeof engines> | undefined;

export async function buildPlanner(
  profile: HomeProfile,
  locale: Locale,
  approvedRules: ReadonlySet<string>,
  enabled: boolean,
  environment: string,
  pin: string | null,
  now = new Date(),
  phrasingPort?: PhrasingPort,
) {
  const { id: profileId, city, timeZone, latitude, longitude } = profile;
  if (pin !== null) {
    try {
      gregorianDay(pin);
    } catch {
      return invalid();
    }
  }
  const panchang = await buildPanchang(
    profile,
    locale,
    approvedRules,
    enabled,
    environment,
    pin,
    now,
    phrasingPort,
  );
  const { instantUtc, localDate, feed: daily } = panchang;
  const meta = { profileId, city, timeZone, localDate, locale };
  if (!daily) return { ...meta, feed: null };

  const e = await (runtime ??= engines().catch((error) => {
    runtime = undefined;
    throw error;
  }));
  const timingCity = { timeZone, latitude, longitude };
  const natal = {
    ...timingCity,
    birthInstantUtc: profile.birthInstantUtc,
    timePrecision: profile.timePrecision,
  };
  const input = { ...natal, timingCity, localDate };
  const month = e.month.computeFacts(input);
  const bounds = calendarWindow(localDate, 'month', timeZone);
  let bestKind = '';
  const today = e.today.computeFacts(input, (kind) => {
    bestKind = kind;
  });
  const calendar = e.vedic.computePanchang({ ...timingCity, instantUtc });
  const projected = projectVedicTodayWindows(today, locale, approvedRules);
  const term = (name: string) =>
    glossaryTerm(name.toLowerCase().replaceAll(' ', '-'), locale) ?? null;
  const moonDays = new Map<string, 'new' | 'full'>();
  const days = Array.from(
    { length: Number(bounds.localEnd.slice(-2)) },
    (_, i) => {
      const date =
        bounds.localStart.slice(0, -2) + String(i + 1).padStart(2, '0');
      const facts =
        date === localDate
          ? today
          : e.today.toneFacts({ ...input, localDate: date }).facts;
      if (facts.tithi === 15 || facts.tithi === 30) {
        const phase = e.vedic.computePanchang({
          ...timingCity,
          instantUtc: facts.convention.anchorUtc,
        }).tithi;
        const moonDate = calendarDate({
          instantUtc: phase.endUtc,
          timeZone,
        });
        if (
          phase.number === facts.tithi &&
          moonDate.startsWith(date.slice(0, 7))
        )
          moonDays.set(moonDate, facts.tithi === 15 ? 'full' : 'new');
      }
      return { date, tone: date < localDate ? null : facts.dayTone };
    },
  );
  const timed = daily.windows;
  const exactAvoid = timed && [
    { ...timed.rahu, kind: 'rahu' as const },
    { ...timed.yamaganda, kind: 'yama' as const },
    { ...timed.gulika, kind: 'gulika' as const },
  ];
  const venus = calendar.windows?.hora
    .slice(0, 12)
    .find(
      (window) =>
        window.lord === 'venus' &&
        ![
          ...projected.avoidWindows,
          ...(projected.bestTime ? [projected.bestTime] : []),
        ].some(
          ({ startUtc, endUtc }) =>
            Date.parse(startUtc) < Date.parse(window.endUtc) &&
            Date.parse(window.startUtc) < Date.parse(endUtc),
        ),
    );
  const dates = Object.fromEntries(
    Object.entries(activities).map(([key, activity]) => {
      if (!approvedRules.has('vedic.muhurta.' + activity)) return [key, []];
      const election = e.vedic.computeMuhurta({
        ...timingCity,
        city,
        activity,
        startUtc: instantUtc,
        endUtc: bounds.endUtc,
        participants: [{ ...natal, chartId: profileId }],
      });
      const care = label('tone/Take care', locale);
      const grouped = new Map<string, PlannerPick>();
      for (const window of projectMuhurta(
        election,
        approvedRules,
        locale,
      )) {
        if (window.localized_tone === care) continue;
        const date = window.startLocal.slice(0, 10);
        const range = { start: window.startLocal, end: window.endLocal };
        const pick = grouped.get(date);
        if (pick) {
          if (
            pick.title === window.localized_tone &&
            pick.windows.length < 3
          )
            pick.windows.push(range);
        } else if (grouped.size < 3) {
          grouped.set(date, {
            date,
            title: window.localized_tone,
            text: window.user_text,
            windows: [range],
          });
        }
      }
      return [
        key,
        [...grouped.values()].sort((a, b) => a.date.localeCompare(b.date)),
      ];
    }),
  ) as Partial<Record<keyof typeof activities, PlannerPick[]>>;

  return {
    ...meta,
    feed: {
      days,
      moonDays: [...moonDays].map(([date, phase]) => ({ date, phase })),
      sunChanges: month.sankranti.map(({ date }) => date),
      dates,
      reading: daily.suits,
      aiLine: daily.aiLine,
      times: {
        best: projected.bestTime && {
          ...projected.bestTime,
          abhijit: bestKind === 'abhijit',
        },
        venus: venus
          ? { startUtc: venus.startUtc, endUtc: venus.endUtc }
          : null,
        avoid:
          exactAvoid ??
          projected.avoidWindows.map((range) => ({
            ...range,
            text: null,
            kind: 'combined' as const,
          })),
        rise: daily.sunriseUtc,
        set: daily.sunsetUtc,
      },
      limbs: [
        { name: term(calendar.tithi.name), end: daily.tithi.endUtc },
        {
          name: term(calendar.nakshatra.name),
          end: daily.nakshatra.endUtc,
        },
        {
          name: term(calendar.yoga.name + '-calendar-yoga')
            ? daily.yoga.name
            : null,
          end: daily.yoga.endUtc,
        },
      ],
    },
  };
}

interface PlannerPick {
  date: string;
  title: string;
  text: string;
  windows: { start: string; end: string }[];
}

export type PlannerDTO = Awaited<ReturnType<typeof buildPlanner>>;
