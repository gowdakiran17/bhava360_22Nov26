import type { PhrasingPort } from '@bhava360/ai';
import { calendarDate, resolveBirth } from '@bhava360/core';
import { createVedicEngine, projectMatching } from '@bhava360/engine-vedic';
import { createSwissEphemeris } from '@bhava360/ephemeris-swiss';
import type { Locale } from '@bhava360/i18n';
import { glossaryTerm, label } from '@bhava360/interpretation';
import { invalid } from './common';
import { homePhrasing } from './home-phrasing';
import type { HomeProfile } from './home';

const tones = new Map<string, 'natural' | 'good' | 'care'>([
  ['Supportive', 'natural'], ['Steady', 'good'], ['Take care', 'care'],
]);
const blockedPhrasing =
  /\p{Nd}|\b(?:could|might|varna|bhakoot|nadi|vashya|tara|yoni|maitri|gana|mars|manglik|kuja|koota)\b|गण|मंगल|कूट|ಗಣ|ಮಂಗಳ|ಕೂಟ/iu;
// The aggregate named band can depend on each of these catalogue rules.
export const matchingReadingIds = [
  'varna', 'vashya', 'tara', 'yoni', 'graha-maitri', 'gana', 'bhakoot', 'nadi',
  'manglik-comparison',
].map((rule) => 'vedic.matching.' + rule);
let runtime: Promise<ReturnType<typeof createVedicEngine>> | undefined;

export async function buildCompatibility(
  active: HomeProfile,
  partners: readonly [HomeProfile, HomeProfile],
  locale: Locale,
  approvedRules: ReadonlySet<string>,
  enabled: boolean,
  environment: string,
  pin: string | null,
  now = new Date(),
  phrasingPort?: PhrasingPort,
) {
  let instantUtc = now.toISOString();
  if (pin !== null) {
    if (environment !== 'test' || !/^\d{4}-\d{2}-\d{2}$/.test(pin)) return invalid();
    try {
      instantUtc = resolveBirth(pin, '12:00', active.timeZone);
    } catch {
      return invalid();
    }
  }
  const localDate = calendarDate({ instantUtc, timeZone: active.timeZone });
  function person(profile: HomeProfile, birthStar: string | null = null) {
    const { id, name, city, timeZone, birthInstantUtc, timePrecision } = profile;
    return { id, name, city, timeZone, birthInstantUtc, timePrecision, birthStar };
  }
  const profileId = active.id;
  const [first, second] = partners;
  const fallback = {
    profileId,
    localDate,
    partners: [person(first), person(second)] as const,
    feed: null,
  };
  if (!enabled) return fallback;

  const engine = await (runtime ??= createSwissEphemeris().then((port) =>
    createVedicEngine(port),
  ).catch((error) => {
    runtime = undefined;
    throw error;
  }));
  // The explicit first and second slots determine the table order. No role is
  // inferred from a name or gender. The route has checked ownership of both.
  const row = { ...first, role: 'row', consent: true } as const;
  const column = { ...second, role: 'column', consent: true } as const;
  const result = engine.computeMatching({ partners: [row, column] });
  const projected = projectMatching(result, locale);
  if (!projected || !result || !('summary' in result.admin)) return fallback;
  const { summary } = result.admin;
  if (!summary) return fallback;

  function birthStar(profile: HomeProfile) {
    const { name } = engine.computeFacts(profile).grahas.moon.nakshatra;
    return glossaryTerm(name.toLowerCase().replaceAll(' ', '-'), locale) ?? null;
  }
  const matched = {
    ...fallback,
    partners: [person(first, birthStar(first)), person(second, birthStar(second))] as const,
  };
  const approved = new Set(approvedRules);
  if (environment === 'test') {
    for (const readingId of matchingReadingIds) approved.add(readingId);
  }
  if (!matchingReadingIds.every((readingId) => approved.has(readingId))) return matched;
  const tone = tones.get(summary.tone);
  if (!tone) return matched;

  // Allowlist the general reading and practical prompts. The approved prompt
  // about resolving disagreements carries no factor name, result or rationale.
  const lines = new Map(summary.messages.map((key, i) => [key, projected.user_text[i]]));
  const lead = [lines.get('understanding'), lines.get(summary.band)].filter(
    (line): line is string => Boolean(line),
  );
  const prose = await homePhrasing(
    phrasingPort, profileId, localDate, 'compatibility/' + first.id + '/' + second.id, locale,
  )('overview', lead, { areaLabels: [] });
  const aiLine = prose.aiLine && !blockedPhrasing.test(prose.aiLine) ? prose.aiLine : null;
  return {
    ...matched,
    feed: {
      tone,
      band: label('tone/' + summary.tone, locale) ?? projected.localized_tone,
      overview: aiLine ?? (lead.join(' ') || null),
      aiLine,
      idea: lines.get('kuja-difference') ?? lines.get('prompt') ?? null,
    },
  };
}

export type CompatibilityDTO = Awaited<ReturnType<typeof buildCompatibility>>;
