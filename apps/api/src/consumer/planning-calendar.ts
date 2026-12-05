import { calendarDate, gregorianDay, resolveBirth } from '@bhava360/core';
import { invalid } from './common';
import type { HomeProfile } from './home';

export { getVedicEngine as planningEngine } from './runtime';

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
