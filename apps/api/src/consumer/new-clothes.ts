import { calendarDate, gregorianDay, localDayBounds, resolveBirth } from '@bhava360/core';
import { projectVedicTodayWindows } from '@bhava360/engine-vedic';
import type { Locale } from '@bhava360/i18n';
import { fromVedicToday } from '@bhava360/interpretation';
import type { HomeProfile } from './home';
import { panchangEngines, panchangInstant, projectPanchangDay } from './panchang';

function dayInstant(day: string, timeZone: string) {
  try {
    gregorianDay(day);
    return resolveBirth(day, '12:00', timeZone);
  } catch {
    return null;
  }
}

export async function buildNewClothes(
  profile: HomeProfile,
  locale: Locale,
  approvedRules: ReadonlySet<string>,
  enabled: boolean,
  environment: string,
  day: string | null,
  pin: string | null = null,
  now = new Date(),
) {
  const { timeZone, latitude, longitude } = profile;
  const clock = panchangInstant(timeZone, environment, pin, now);
  const selected = day === null ? clock : dayInstant(day, timeZone);
  const meta = { profileId: profile.id, name: profile.name, city: profile.city, timeZone };
  if (!enabled) return { ...meta, localDate: calendarDate({ instantUtc: selected ?? clock, timeZone }), unavailableDay: day !== null, feed: null };

  const { calendar, today } = await panchangEngines();
  const timingCity = { latitude, longitude, timeZone };
  function compute(date: string, instantUtc: string) {
    const p = calendar.computePanchang({ ...timingCity, instantUtc });
    const facts = today.computeFacts({
      ...timingCity, timingCity, localDate: date,
      birthInstantUtc: profile.birthInstantUtc, timePrecision: profile.timePrecision,
    });
    const approved = new Set(approvedRules);
    if (environment === 'test') {
      for (const signal of fromVedicToday(facts).signals)
        if (signal.readingId) approved.add(signal.readingId);
    }
    const projected = projectVedicTodayWindows(facts, locale, approved);
    // The daily projection can merge adjacent ranges. Retain each named Panchang range.
    function quiet(window: { startUtc: string; endUtc: string }) {
      return projected.avoidWindows.find(({ startUtc, endUtc }) =>
        startUtc === window.startUtc && endUtc === window.endUtc) ?? window;
    }
    const { tithi, nakshatra, yoga, karana, masa, paksha, sunriseUtc, sunsetUtc, moonriseUtc, moonsetUtc } = projectPanchangDay(p, locale);
    return {
      date, tithi: tithi.name, nakshatra: nakshatra.name, yoga: yoga.name, karana: karana.name, masa, paksha,
      sunriseUtc, sunsetUtc, moonriseUtc, moonsetUtc,
      windows: p.windows && {
        abhijit: p.windows.abhijit,
        rahu: quiet(p.windows.rahuKaal),
        yamaganda: quiet(p.windows.yamaganda),
        gulika: quiet(p.windows.gulika),
      },
    };
  }

  function buildDays(instantUtc: string, unavailableDay: boolean) {
    const localDate = calendarDate({ instantUtc, timeZone });
    const current = compute(localDate, instantUtc);
    const upcoming = [1, 2, 3].map(offset => {
      const { date } = localDayBounds(instantUtc, timeZone, offset);
      const noon = dayInstant(date, timeZone);
      return { date, facts: noon ? compute(date, noon) : null };
    });
    // There is no approved clothes reading to project or send to the phrasing port.
    return { ...meta, localDate, unavailableDay, feed: { day: current, upcoming, verdict: null } };
  }

  if (selected === null) return buildDays(clock, true);
  try {
    return buildDays(selected, false);
  } catch (error) {
    if (selected === clock || !(error instanceof RangeError)) throw error;
    return buildDays(clock, true);
  }
}

export type NewClothesDTO = Awaited<ReturnType<typeof buildNewClothes>>;
