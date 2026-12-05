import { calendarDate, gregorianDay, resolveBirth } from '@bhava360/core';
import { invalid } from './common';
import type { HomeProfile } from './home';

import { factsCache } from './facts-cache';
import { getVedicTodayEngine } from './runtime';

export { getVedicEngine as planningEngine } from './runtime';

type Anchor = ReturnType<Awaited<ReturnType<typeof getVedicTodayEngine>>['anchorTone']>;
const dayAnchors = factsCache<Anchor>(512);

export function planningDayAnchor(profile: HomeProfile, localDate: string) {
  const { timeZone, latitude, longitude, birthInstantUtc, timePrecision } = profile;
  const timingCity = { timeZone, latitude, longitude };
  const natal = { ...timingCity, birthInstantUtc, timePrecision };
  return dayAnchors([profile.id, natal, localDate], async () =>
    (await getVedicTodayEngine()).anchorTone({ ...natal, timingCity, localDate }));
}

export function planningMeta(profile: HomeProfile, environment: string, pin: string | null, now: Date) {
  const { id: profileId, name, city, timeZone } = profile;
  let instantUtc = now.toISOString();
  if (pin !== null) {
    if (environment !== 'test') return invalid();
    try {
      gregorianDay(pin);
      instantUtc = resolveBirth(pin, '12:00', timeZone);
    } catch {
      return invalid();
    }
  }
  return { profileId, name, city, timeZone, localDate: calendarDate({ instantUtc, timeZone }) };
}
