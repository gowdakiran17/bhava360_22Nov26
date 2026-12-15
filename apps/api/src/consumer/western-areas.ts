import type { Locale } from '@bhava360/i18n';
import type { WesternEphemerisPort } from '@bhava360/core';
import {
  createWesternPatternEngine, createWesternProgressionEngine, createWesternReturnEngine,
  createWesternSolarArcEngine, createWesternTransitEngine, projectWesternPatterns,
  projectWesternProgressions, projectWesternReturns, projectWesternSolarArc, projectWesternTransits,
} from '@bhava360/engine-western';
import type { HomeProfile } from './home';

export function westernAreaLines(
  port: WesternEphemerisPort, profile: HomeProfile, locale: Locale, approved: ReadonlySet<string>,
  enabled: readonly string[], day: { startUtc: string; endUtc: string },
) {
  const input = {
    ...profile, instantUtc: day.startUtc, windowStartUtc: day.startUtc, windowEndUtc: day.endUtc,
  };
  const lines = new Set<string>();
  function add(view: { user_text: string[] } | null) {
    for (const line of view?.user_text ?? []) lines.add(line);
  }
  const transits = createWesternTransitEngine(port);
  const patterns = createWesternPatternEngine(port);
  const progressions = createWesternProgressionEngine(port);
  const returns = createWesternReturnEngine(port);
  const arc = createWesternSolarArcEngine(port);
  if (enabled.includes(patterns.featureFlag))
    add(projectWesternPatterns(patterns.computeFacts(profile), locale, approved));
  // Only offer time-specific readings for a known birth instant and a complete post-birth day.
  if (profile.timePrecision === 'known' && Date.parse(day.startUtc) >= Date.parse(profile.birthInstantUtc)) {
    if (enabled.includes(transits.featureFlag))
      add(projectWesternTransits(transits.computeFacts(input), locale, approved));
    if (enabled.includes(progressions.featureFlag))
      add(projectWesternProgressions(progressions.computeFacts(input), locale, approved));
    if (enabled.includes(returns.featureFlag))
      add(projectWesternReturns(returns.computeFacts(input), locale, approved));
    if (enabled.includes(arc.featureFlag) && enabled.includes('engine.western.r3'))
      add(projectWesternSolarArc(arc.computeFacts(input), locale, approved, { r3Enabled: true }));
  }
  return [...lines];
}
