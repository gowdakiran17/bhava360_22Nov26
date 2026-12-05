import { calendarDate, calendarWindow, gregorianDay, localDayBounds, resolveBirth } from '@bhava360/core';
import { projectMuhurta } from '@bhava360/engine-vedic';
import type { Locale } from '@bhava360/i18n';
import { glossaryMeaning } from '@bhava360/interpretation';
import { muhurtaApprovals } from './dates';
import type { HomeProfile } from './home';
import { panchangInstant, projectPanchangDay } from './panchang';
import { planningEngine } from './planning-calendar';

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

  const calendar = await planningEngine();
  const timingCity = { latitude, longitude, timeZone };
  const approved = muhurtaApprovals(approvedRules, environment, ['purchase']);
  const notes = {
    abhijit: glossaryMeaning('abhijit-muhurta', locale),
    rahu: glossaryMeaning('rahu-kalam', locale),
    tithi: glossaryMeaning('tithi', locale),
    nakshatra: glossaryMeaning('nakshatra', locale),
    yoga: glossaryMeaning('yoga', locale),
    karana: glossaryMeaning('karana', locale),
  };
  function compute(date: string, instantUtc: string) {
    const p = calendar.computePanchang({ ...timingCity, instantUtc });
    const { startUtc, endUtc } = calendarWindow(date, 'day', timeZone);
    const purchaseWindows = approved.has('vedic.muhurta.purchase')
      ? projectMuhurta(calendar.computeMuhurta({
        ...timingCity, city: profile.city, activity: 'purchase', startUtc, endUtc,
        participants: [{
          ...timingCity, chartId: profile.id, birthInstantUtc: profile.birthInstantUtc,
          timePrecision: profile.timePrecision,
        }],
      }), approved, locale)
      : [];
    const { tithi, nakshatra, yoga, karana, masa, paksha, sunriseUtc, sunsetUtc, moonriseUtc, moonsetUtc } = projectPanchangDay(p, locale);
    return {
      date, purchaseWindows, verdict: purchaseWindows[0] ?? null, tithi: tithi.name, nakshatra: nakshatra.name, yoga: yoga.name, karana: karana.name, masa, paksha,
      sunriseUtc, sunsetUtc, moonriseUtc, moonsetUtc,
      windows: p.windows && {
        abhijit: p.windows.abhijit,
        rahu: p.windows.rahuKaal,
        yamaganda: p.windows.yamaganda,
        gulika: p.windows.gulika,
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
    return { ...meta, localDate, unavailableDay, feed: { day: current, upcoming, notes, verdict: current.verdict } };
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
