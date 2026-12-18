import { setImmediate } from 'node:timers/promises';
import type { PhrasingPort } from '@bhava360/ai';
import { calendarWindow, gregorianDay } from '@bhava360/core';
import { projectMuhurta } from '@bhava360/engine-vedic';
import type { Locale } from '@bhava360/i18n';
import { homeCopySelection, label } from '@bhava360/interpretation';
import { practicalDateWindows } from './date-windows';
import { factsCache } from './facts-cache';
import { invalid } from './common';
import type { HomeProfile } from './home';
import { homePhrasing } from './home-phrasing';
import { planningDayAnchor, planningEngine, planningMeta } from './planning-calendar';

const activities = new Set([
  'marriage', 'griha-pravesha', 'business-start', 'signing', 'purchase',
  'vehicle-purchase', 'joining-job', 'naming', 'travel',
  'property-registration', 'education-start', 'starting-work', 'puja', 'important-talk', 'family-visit', 'focused-work',
]);
const readings = ['supportive', 'steady', 'take-care'].map(tone => 'vedic.muhurta.window-' + tone);
export function muhurtaApprovals(approvedRules: ReadonlySet<string>, environment: string, activities: readonly string[]) {
  const approved = new Set(approvedRules);
  if (environment === 'test') {
    for (const activity of activities) approved.add('vedic.muhurta.' + activity);
    for (const readingId of readings) approved.add(readingId);
  }
  return approved;
}

type DateEngine = Awaited<ReturnType<typeof planningEngine>>;
const dateFacts = factsCache<ReturnType<DateEngine['computeMuhurta']>>(12);

type Window = ReturnType<typeof projectMuhurta>[number];

function endLimit(from: string) {
  const { year, month, day } = gregorianDay(from);
  const limit = new Date(from + 'T00:00:00Z');
  // Clamp Feb 29 to the last day of February in a non-leap anniversary year.
  limit.setUTCFullYear(year + 1, month - 1, day);
  if (limit.getUTCMonth() !== month - 1) limit.setUTCDate(0);
  return limit.toISOString().split('T')[0];
}

export async function buildDates(
  profile: HomeProfile,
  { activity, from, to, partner }: {
    activity: string | null;
    from: string | null;
    to: string | null;
    partner?: HomeProfile;
  },
  locale: Locale,
  approvedRules: ReadonlySet<string>,
  enabled: boolean,
  environment: string,
  pin: string | null,
  now = new Date(),
  phrasingPort?: PhrasingPort,
) {
  const meta = planningMeta(profile, environment, pin, now);
  if (activity === null || (!activities.has(activity) && activity !== 'first-food')) return invalid();
  const { timeZone, latitude, longitude, city } = profile;
  let startUtc: string, endUtc: string;
  try {
    if (!from || !to || from > to || to >= endLimit(from)) return invalid();
    startUtc = calendarWindow(from, 'day', timeZone).startUtc;
    endUtc = calendarWindow(to, 'day', timeZone).endUtc;
  } catch {
    return invalid();
  }
  const response = { ...meta, activity, from, to, partnerId: partner?.id ?? null };
  if (!enabled) return { ...response, feed: null };
  if (activity === 'first-food' || (activity === 'marriage' && !partner))
    return { ...response, feed: { windows: [], aiLine: null } };

  const approved = muhurtaApprovals(approvedRules, environment, [activity]);
  if (!approved.has('vedic.muhurta.' + activity) || !readings.some(id => approved.has(id)))
    return { ...response, feed: { windows: [], aiLine: null } };

  const engine = await planningEngine();
  const selection = { activity, city, latitude, longitude, timeZone, startUtc, endUtc };
  const participant = ({ id, birthInstantUtc, timeZone, timePrecision }: HomeProfile) =>
    ({ chartId: id, birthInstantUtc, timeZone, timePrecision });
  async function compute(people: HomeProfile[]) {
    const participants = people.map(participant);
    const input = { ...selection, participants };
    const facts = await dateFacts(
      [activity, latitude, longitude, timeZone, startUtc, endUtc, participants],
      () => engine.computeMuhurta(input),
    );
    return projectMuhurta(facts, approved, locale);
  }

  // Marriage takes two charts. The other profiles accept one chart per evaluation.
  // Their partitions share the event place, so joint results use the common windows.
  let windows: Window[];
  if (partner && activity !== 'marriage') {
    const key = (window: Window) => window.startLocal + '/' + window.endLocal;
    const [own, partnerWindows] = await Promise.all([compute([profile]), compute([partner])]);
    const other = new Set(partnerWindows.map(key));
    windows = own.filter(window => other.has(key(window)));
  } else {
    windows = await compute(partner ? [profile, partner] : [profile]);
  }

  windows = practicalDateWindows(windows);
  const take = homeCopySelection(locale);
  const lines = [...new Set(windows.map(window => take(window.user_text)))].filter(
    (line): line is string => Boolean(line),
  );
  const phrasing = homePhrasing(phrasingPort, profile.id, meta.localDate, 'dates', locale)(
    activity, lines, { firstName: profile.name.trim().split(/\s+/)[0], areaLabels: [] },
  );
  async function tonesByDay() {
    const dayTones: Record<string, Awaited<ReturnType<typeof planningDayAnchor>>['dayTone']> = {};
    for (const date of new Set(windows.map(window => window.startLocal.slice(0, 10)))) {
      await setImmediate();
      dayTones[date] = (await planningDayAnchor(profile, date)).dayTone;
    }
    return dayTones;
  }
  const [{ aiLine }, dayTones] = await Promise.all([phrasing, tonesByDay()]);
  const care = label('tone/Take care', locale);
  return { ...response, feed: { aiLine, dayTones, windows: windows.map(window => ({
    ...window,
    why: window.localized_tone === care ? null : window.user_text,
    keepFree: window.localized_tone === care ? window.user_text : null,
  })) } };
}

export type DatesDTO = Awaited<ReturnType<typeof buildDates>>;
