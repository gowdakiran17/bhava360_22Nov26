import { birthEpoch, calendarWindow, startOfCivilDay } from '@bhava360/core';
import { factsCache } from './facts-cache';
import type { HomeProfile } from './home';
import { planningEngine, planningMeta } from './planning-calendar';

type Engine = Awaited<ReturnType<typeof planningEngine>>;
const eclipseWeeks = factsCache<ReturnType<Engine['nextEclipses']>>(96);

export async function buildEclipses(
  profile: HomeProfile, enabled: boolean, environment: string, pin: string | null, now: Date,
) {
  const meta = planningMeta(profile, environment, pin, now);
  const { timeZone, latitude, longitude } = profile;
  if (!enabled) return { ...meta, feed: null };
  const week = calendarWindow(meta.localDate, 'week', timeZone);
  const readWeek = (start: string) => eclipseWeeks([profile.id, latitude, longitude, start], async () =>
    (await planningEngine()).nextEclipses(birthEpoch(start, timeZone, 'known').jdUt, latitude, longitude),
  );
  const cached = await readWeek(week.startUtc);
  if (!cached) return { ...meta, feed: null };
  const cutoff = pin ? Date.parse(startOfCivilDay(meta.localDate, timeZone)) : now.getTime();
  const future = cached.events.filter(event => Date.parse(event.lastContactUtc) >= cutoff);
  const nextWeek = future.length < 4 || (cached.nextVisible && Date.parse(cached.nextVisible.lastContactUtc) < cutoff)
    ? await readWeek(week.endUtc) : null;
  const upcoming = [...new Map([...future, ...(nextWeek?.events ?? [])].map(event => [event.maximumUtc, event])).values()];
  const events = (['solar', 'lunar'] as const).flatMap(kind => upcoming.filter(event => event.kind === kind).slice(0, 2))
    .sort((a, b) => a.maximumUtc.localeCompare(b.maximumUtc));
  const nextVisible = cached.nextVisible && Date.parse(cached.nextVisible.lastContactUtc) >= cutoff
    ? cached.nextVisible : nextWeek?.nextVisible ?? null;
  const project = (event: NonNullable<typeof nextVisible>) => ({
    ...event,
    sutak: event.visible && !event.penumbral ? {
      startUtc: new Date(Date.parse(event.firstContactUtc) - (event.kind === 'solar' ? 12 : 9) * 3_600_000).toISOString(),
      endUtc: event.lastContactUtc,
    } : null,
  });
  return {
    ...meta,
    feed: {
      events: events.map(project),
      nextVisible: nextVisible ? project(nextVisible) : null,
    },
  };
}

export type EclipsesDTO = Awaited<ReturnType<typeof buildEclipses>>;
