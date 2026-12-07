import { kbJson } from '@bhava360/core/kb-json';
import { numerology, previewNumerologyName } from '@bhava360/engine-numerology';
import { glossaryTerm } from '@bhava360/interpretation';
import { catalogue, type Locale } from '@bhava360/i18n';
import { invalid } from './common';
import type { HomeProfile } from './home';
import { namingSounds } from './naming-sounds';
import { getVedicEngine } from './runtime';

export const numerologyPlanets = ['Sun', 'Moon', 'Jupiter', 'Rahu', 'Mercury', 'Venus', 'Ketu', 'Saturn', 'Mars'] as const;
export function numerologyNameNumber(confirmedLatin: string) {
  return numerology.computeFacts({ system: 'chaldean', confirmedLatin }).admin.metrics['name-root'].value;
}

type NameProfile = Pick<HomeProfile, 'id' | 'timePrecision'>;
type NameOrigin = { sound: string; star: string; house: number | null };

export function firstNameSound(spelling: string) {
  const opening = spelling.toLowerCase();
  const matches = Object.entries(namingSounds()).flatMap(([star, sounds]) =>
    sounds.flatMap((sound, index) => opening.startsWith(sound.toLowerCase()) ? [{ star, sound, index }] : []));
  return matches.sort((a, b) => b.sound.length - a.sound.length)[0] ?? null;
}

export function nameDecisionView(profile: NameProfile, name: string, number: number, origin: NameOrigin | null, locale: Locale) {
  const c = catalogue(locale);
  const planet = numerologyPlanets[number - 1];
  return {
    profileId: profile.id,
    result: {
      name,
      number,
      planet: planet ? c[`chart${planet}`] : null,
      origin: origin && { ...origin, star: glossaryTerm(origin.star, locale) ?? origin.star },
      needsBirthTime: profile.timePrecision === 'unknown',
    },
  };
}

type Stars = { resources: { 'vedic/nakshatras/catalog.yaml': { nakshatras: { id: string; number: number }[] } } };

export async function buildNameDecision(profile: HomeProfile, body: Record<string, unknown>, locale: Locale, vedicEnabled: boolean) {
  const { name: input, nameType, profileId, confirmedLatin } = body;
  if (profileId !== profile.id || (nameType !== 'person' && nameType !== 'business')
      || typeof input !== 'string' || input.length > 80 || !input.trim()
      || (confirmedLatin !== undefined && (typeof confirmedLatin !== 'string' || confirmedLatin.length > 80))) return invalid();
  const name = input.trim();
  const script = /\p{Script=Kannada}/u.test(name) ? 'kn' : /\p{Script=Devanagari}/u.test(name) ? 'hi' : null;
  let spelling: string;
  let number: number;
  try {
    if (script && !confirmedLatin) {
      const preview = previewNumerologyName(name, script);
      return { profileId: profile.id, preview: preview.spelling };
    }
    spelling = (typeof confirmedLatin === 'string' ? confirmedLatin.trim() : name);
    const value = numerologyNameNumber(spelling);
    if (!value) return invalid();
    number = value;
  } catch (error) {
    if (error instanceof RangeError) return invalid();
    throw error;
  }

  const match = firstNameSound(spelling);
  let origin: NameOrigin | null = null;
  if (match && vedicEnabled) {
    const { nakshatras } = kbJson<Stars>('admin/vedic').resources['vedic/nakshatras/catalog.yaml'];
    const star = nakshatras.find(entry => entry.id === match.star);
    const lagna = profile.timePrecision === 'unknown' ? null : (await getVedicEngine()).computeFacts(profile).lagna;
    const sign = star ? Math.floor(((star.number - 1) * 4 + match.index) / 9) + 1 : null;
    origin = { sound: match.sound, star: match.star, house: sign && lagna ? (sign - lagna.sign + 12) % 12 + 1 : null };
  }
  return nameDecisionView(profile, name, number, origin, locale);
}

export type NameDecisionDTO = Awaited<ReturnType<typeof buildNameDecision>>;
