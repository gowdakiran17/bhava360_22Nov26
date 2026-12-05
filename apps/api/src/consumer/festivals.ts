import { calendarWindow, resolveBirth } from '@bhava360/core';
import { invalid } from './common';
import { factsCache } from './facts-cache';
import type { HomeProfile } from './home';
import { planningEngine, planningMeta } from './planning-calendar';

type Festival = Pick<ReturnType<Awaited<ReturnType<typeof planningEngine>>['computeFestivalDays']>[number],
  'id' | 'date' | 'startUtc' | 'endUtc' | 'parana'>;
const festivalMonths = factsCache<Festival[]>(96);

export async function buildFestivals(
  profile: HomeProfile,
  month: string | null,
  enabled: boolean,
  environment: string,
  pin: string | null,
  now = new Date(),
  calendarProfile: string | null = null,
) {
  calendarProfile ??= 'amanta';
  if (calendarProfile !== 'amanta' && calendarProfile !== 'purnimanta') return invalid();
  const convention = calendarProfile;
  const meta = planningMeta(profile, environment, pin, now);
  month ??= meta.localDate.slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(month)) return invalid();
  const { timeZone, latitude, longitude } = profile;
  let days: number;
  try {
    days = Number(calendarWindow(month + '-01', 'month', 'UTC').localEnd.slice(-2));
  } catch {
    return invalid();
  }
  if (!enabled) return { ...meta, month, feed: null };

  const festivals = await festivalMonths([profile.id, timeZone, latitude, longitude, month, convention], async () => {
    const engine = await planningEngine();
    const instants = Array.from({ length: days }, (_, i) => {
      const day = month + '-' + String(i + 1).padStart(2, '0');
      try {
        return [resolveBirth(day, '12:00', timeZone, 'earlier')];
      } catch {
        // An IANA zone can skip a civil date altogether.
        return [];
      }
    }).flat();
    return engine.computeFestivalDays({ latitude, longitude, timeZone, calendarProfile: convention }, instants)
      .map(({ id, date, startUtc, endUtc, parana }) => ({ id, date, startUtc, endUtc, parana }));
  });
  return { ...meta, month, feed: { festivals } };
}

export type FestivalsDTO = Awaited<ReturnType<typeof buildFestivals>>;
