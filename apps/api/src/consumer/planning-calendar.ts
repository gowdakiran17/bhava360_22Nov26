import { calendarDate, gregorianDay, resolveBirth } from '@bhava360/core';
import { createVedicEngine } from '@bhava360/engine-vedic';
import { createSwissEphemeris } from '@bhava360/ephemeris-swiss';
import { invalid } from './common';
import type { HomeProfile } from './home';

let engine: Promise<ReturnType<typeof createVedicEngine>> | undefined;
export function planningEngine() {
  return engine ??= createSwissEphemeris().then(port => createVedicEngine(port)).catch(error => {
    engine = undefined;
    throw error;
  });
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
