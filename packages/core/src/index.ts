export type Result<T> = { ok: true; value: T } | { ok: false; reason: string };

export interface ZonedClock {
  readonly instantUtc: string;
  readonly timeZone: string;
}

export function calendarDate(clock: ZonedClock): string {
  if (!clock.instantUtc.endsWith('Z')) throw new Error('Expected a UTC instant');
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: clock.timeZone, year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date(clock.instantUtc));
}

export interface EngineModule<Input, Facts> {
  id: string;
  inputs: readonly (keyof Input)[];
  factsSchema: Readonly<Record<keyof Facts, string>>;
  screens: readonly string[];
  namespace: string;
  featureFlag: string;
  computeFacts(input: Input, clock: ZonedClock): Facts;
}

// Only this explicit allowlist crosses the consumer response boundary.
export function toPublicProjection(reading: { text: string; evidence: readonly string[] }) {
  return { text: reading.text };
}
export { resolveBirth, gregorianDay, startOfCivilDay, calendarWindow } from './birth';
export * from './ephemeris';

// Kannada and Hindi separate earlier items with commas and the last with a conjunction.
export function localizedList(items: readonly string[], locale: 'en' | 'kn' | 'hi') {
  if (items.length < 2) return items.join('');
  if (locale === 'en') return new Intl.ListFormat('en', {type:'conjunction'}).format(items);
  return items.slice(0,-1).join(', ') + (locale === 'kn' ? ' ಮತ್ತು ' : ' और ') + items.at(-1);
}

export function areaList(labels: readonly string[], locale: 'en' | 'kn' | 'hi') {
  const areas = labels.slice(0, 2);
  return locale === 'en' ? localizedList(areas, locale) : areas.join(', ');
}
