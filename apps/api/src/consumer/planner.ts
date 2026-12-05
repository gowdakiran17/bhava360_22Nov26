import { setImmediate } from 'node:timers/promises';
import { calendarDate, calendarWindow, gregorianDay, startOfCivilDay } from '@bhava360/core';
import {
  projectMuhurta,
  projectVedicTodayWindows,
  solarIngressDates,
} from '@bhava360/engine-vedic';
import type { Locale } from '@bhava360/i18n';
import { glossaryTerm, label } from '@bhava360/interpretation';
import type { PhrasingPort } from '@bhava360/ai';
import type { HomeProfile } from './home';
import { buildPanchangWithCalendar } from './panchang';
import { muhurtaApprovals } from './dates';
import { practicalDateWindows } from './date-windows';
import { invalid } from './common';
import { factsCache } from './facts-cache';
import { planningDayAnchor, planningMeta } from './planning-calendar';
import { getConsumerTodayFacts, getSwissEphemeris, getVedicEngine } from './runtime';

const activities = {
  plannerVehicle: 'vehicle-purchase',
  plannerWork: 'starting-work',
  plannerTravel: 'travel',
  plannerProperty: 'property-registration',
  plannerCeremony: 'puja',
} as const;

const plannerMonths = factsCache<{
  days: { date: string; tone: 'Supportive' | 'Steady' | 'Take care' }[];
  moonDays: { date: string; phase: 'new' | 'full' }[];
  sunChanges: string[];
}>(64);

export async function buildPlanner(
  profile: HomeProfile,
  locale: Locale,
  approvedRules: ReadonlySet<string>,
  enabled: boolean,
  environment: string,
  pin: string | null,
  now = new Date(),
  phrasingPort?: PhrasingPort,
  selection?: { month?: string | null; day?: string | null },
) {
  const { id: profileId, city, timeZone, latitude, longitude } = profile;
  const todayDate = planningMeta(profile, environment, pin, now).localDate;
  const chosenDate = selection?.day ?? (selection?.month ? selection.month + '-01' : null);
  const { response: panchang, calendar } = await buildPanchangWithCalendar(
    profile,
    locale,
    approvedRules,
    enabled,
    environment,
    pin,
    now,
    chosenDate === null ? phrasingPort : undefined,
    false,
    chosenDate,
  );
  const { localDate, feed: daily } = panchang;
  const meta = { profileId, city, timeZone, localDate, locale, ...(selection?.day || selection?.month ? { todayDate } : {}) };
  if (!daily || !calendar) return { ...meta, feed: null };

  const [calendarEngine, ephemeris] = await Promise.all([
    getVedicEngine(),
    getSwissEphemeris(),
  ]);
  const timingCity = { timeZone, latitude, longitude };
  const natal = {
    ...timingCity,
    birthInstantUtc: profile.birthInstantUtc,
    timePrecision: profile.timePrecision,
  };
  const input = { ...natal, timingCity, localDate };
  const bounds = calendarWindow(localDate, 'month', timeZone);
  const { today, bestKind } = await getConsumerTodayFacts(profileId, input);
  const projected = projectVedicTodayWindows(today, locale, approvedRules);
  const term = (name: string) =>
    glossaryTerm(name.toLowerCase().replaceAll(' ', '-'), locale) ?? null;
  const month = await plannerMonths([profileId, natal, bounds.localStart], async () => {
    const moonDays = new Map<string, 'new' | 'full'>();
    const days = [];
    const length = Number(bounds.localEnd.slice(-2));
    for (let day = 1; day <= length; day++) {
      // Let other HTTP requests progress while filling a cold month.
      await setImmediate();
      const date = bounds.localStart.slice(0, -2) + String(day).padStart(2, '0');
      const facts = await planningDayAnchor(profile, date);
      if (facts.tithi === 15 || facts.tithi === 30) {
        const phase = calendarEngine.computePanchangTithi({
          ...timingCity,
          instantUtc: facts.anchorUtc,
        });
        const moonDate = calendarDate({ instantUtc: phase.endUtc, timeZone });
        if (phase.number === facts.tithi && moonDate.startsWith(date.slice(0, 7)))
          moonDays.set(moonDate, facts.tithi === 15 ? 'full' : 'new');
      }
      days.push({ date, tone: facts.dayTone });
    }
    return {
      days,
      moonDays: [...moonDays].map(([date, phase]) => ({ date, phase })),
      sunChanges: solarIngressDates(ephemeris, bounds.startUtc, bounds.endUtc, timeZone),
    };
  });
  const timed = daily.windows;
  const exactAvoid = timed && [
    { ...timed.rahu, text: null, kind: 'rahu' as const },
    { ...timed.yamaganda, text: null, kind: 'yama' as const },
    { ...timed.gulika, text: null, kind: 'gulika' as const },
  ];
  const combined = projected.avoidWindows.filter(window =>
    !exactAvoid?.some(exact => exact.startUtc === window.startUtc && exact.endUtc === window.endUtc))
    .map(window => ({ ...window, text: null, kind: 'combined' as const }));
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
  return {
    ...meta,
    feed: {
      ...month,
      days: month.days.map(({ date, tone }) => ({ date, tone: date < todayDate ? null : tone })),
      hasBirthTime: profile.timePrecision !== 'unknown',
      reading: daily.suits,
      aiLine: daily.aiLine,
      times: {
        abhijit: timed?.abhijit ?? null,
        best: projected.bestTime && {
          ...projected.bestTime,
          abhijit: bestKind === 'abhijit',
        },
        venus: venus
          ? { startUtc: venus.startUtc, endUtc: venus.endUtc }
          : null,
        avoid: [...(exactAvoid ?? []), ...combined],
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

export interface PlannerPick {
  date: string;
  title: string;
  text: string;
  windows: { start: string; end: string }[];
}

export type PlannerDTO = Awaited<ReturnType<typeof buildPlanner>>;


type Election = ReturnType<Awaited<ReturnType<typeof getVedicEngine>>['computeMuhurta']>;
const electionBatches = factsCache<Election>(32);

export async function buildPlannerDates(
  profile: HomeProfile,
  activity: string | null,
  from: string | null,
  locale: Locale,
  approvedRules: ReadonlySet<string>,
  enabled: boolean,
  environment: string,
  pin: string | null,
  now = new Date(),
) {
  if (!activity || !Object.hasOwn(activities, activity)) return invalid();
  const electionActivity = activities[activity as keyof typeof activities];
  const { profileId, localDate, timeZone, city } = planningMeta(profile, environment, pin, now);
  const bounds = calendarWindow(localDate, 'month', timeZone);
  const date = from ?? localDate;
  try {
    gregorianDay(date);
  } catch {
    return invalid();
  }
  if (date < localDate || date > bounds.localEnd) return invalid();

  const empty = { profileId, localDate, picks: [] as PlannerPick[], care: [] as string[], next: null as string | null };
  const approved = muhurtaApprovals(approvedRules, environment, Object.values(activities));
  if (!enabled || !approved.has('vedic.muhurta.' + electionActivity) ||
    !['supportive', 'steady'].some(tone => approved.has('vedic.muhurta.window-' + tone)))
    return empty;

  // Bound each request to three local days, with a cursor for later dates.
  const after = new Date(date + 'T00:00:00Z');
  after.setUTCDate(after.getUTCDate() + 3);
  const next = after.toISOString().slice(0, 10);
  const startUtc = startOfCivilDay(date, timeZone);
  const endUtc = next > bounds.localEnd ? bounds.endUtc : startOfCivilDay(next, timeZone);
  const { latitude, longitude, birthInstantUtc, timePrecision } = profile;
  const place = { city, timeZone, latitude, longitude };
  const natal = { timeZone, latitude, longitude, birthInstantUtc, timePrecision, chartId: profileId };
  const election = await electionBatches([natal, startUtc, endUtc, electionActivity], async () =>
    (await getVedicEngine()).computeMuhurta({
      ...place, activity: electionActivity, startUtc, endUtc, participants: [natal],
    }),
  );
  if (election.admin.ranked.length === 0 && election.admin.windows.length === 1 &&
    election.admin.windows[0].status === 'limited' && election.admin.windows[0].startUtc === startUtc &&
    election.admin.windows[0].endUtc === endUtc) return empty;

  const care = label('tone/Take care', locale);
  const supportive = label('tone/Supportive', locale);
  const ranked = activity === 'plannerVehicle' ? election.admin.ranked : election.admin.ranked.filter(window => {
    const directions = Object.values(window.evidence.directions);
    return directions.includes('support') && !directions.includes('avoid');
  });
  const windows = practicalDateWindows(projectMuhurta({ admin: { ranked } }, approved, locale))
    .sort((a, b) => Number(b.localized_tone === supportive) - Number(a.localized_tone === supportive));
  const cutoff = pin ? Date.parse(startOfCivilDay(localDate, timeZone)) : now.getTime();
  const grouped = new Map<string, PlannerPick>();
  const careDays = new Set(projectMuhurta(election, approved, locale)
    .filter(window => window.localized_tone === care && Date.parse(window.startLocal) >= cutoff)
    .map(window => window.startLocal.slice(0, 10)));
  for (const window of windows) {
    if (window.localized_tone === care || Date.parse(window.startLocal) < cutoff) continue;
    const date = window.startLocal.slice(0, 10);
    const range = { start: window.startLocal, end: window.endLocal };
    const pick = grouped.get(date);
    if (!pick) grouped.set(date, {
      date, title: window.localized_tone, text: window.user_text, windows: [range],
    });
    else if (pick.title === window.localized_tone && pick.windows.length < 3) pick.windows.push(range);
  }
  return {
    profileId,
    localDate,
    care: [...careDays].filter(date => !grouped.has(date)).sort(),
    picks: [...grouped.values()].sort((a, b) => a.date.localeCompare(b.date)),
    next: next <= bounds.localEnd ? next : null,
  };
}

export type PlannerDatesDTO = Awaited<ReturnType<typeof buildPlannerDates>>;
