import type { PhrasingPort } from '@bhava360/ai';
import { kbJson } from '@bhava360/core/kb-json';
import { calendarDate, resolveBirth } from '@bhava360/core';
import { projectMatching } from '@bhava360/engine-vedic';
import { numerology } from '@bhava360/engine-numerology';
import { createWesternSynastryEngine, projectWesternSynastry } from '@bhava360/engine-western';
import { catalogue, type Locale } from '@bhava360/i18n';
import { glossaryTerm, label } from '@bhava360/interpretation';
import { invalid } from './common';
import { homePhrasing } from './home-phrasing';
import { kannadaSourceCopy } from './kannada-source-copy';
import type { HomeProfile } from './home';
import { getSwissEphemeris, getVedicEngine } from './runtime';

const tones = { Supportive: 'natural', Steady: 'good', 'Take care': 'care' } as const;
type Tone = keyof typeof tones;
function isTone(tone: string): tone is Tone {
  return Object.hasOwn(tones, tone);
}
const blockedPhrasing =
  /\p{Nd}|[%✦]|\b(?:could|might|will|guaranteed|destined|doomed|danger|score|percent|varna|bhakoot|nadi|vashya|tara|yoni|maitri|gana|mars|manglik|kuja|koota|gemstones?)\b|गण|मंगल|कूट|ಗಣ|ಮಂಗಳ|ಕೂಟ/iu;

function publicSentence(text: string | null | undefined) {
  return text && !blockedPhrasing.test(text) ? text : null;
}

// Match the approved display table: shared values, family, energy, mutual
// pull, wellbeing, closeness, friendship and temperament.
const factors = ['varna', 'bhakoot', 'nadi', 'vashya', 'tara', 'yoni', 'graha-maitri', 'gana'] as const;
export const matchingReadingIds = [...factors, 'manglik-comparison'].map((rule) => 'vedic.matching.' + rule);

const westernPoints = ['sun', 'moon', 'venus'] as const;
const aspectBands = {
  sextile: 'Supportive', trine: 'Supportive', square: 'Take care', opposition: 'Take care', conjunction: 'Steady',
} as const;
const westernApproval = 'western.synastry.two-chart-contact';
const lifePathApproval = 'numerology.pythagorean.life-path';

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
  modules = { western: false, numerology: false },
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
  const c = catalogue(locale);
  const approved = new Set(approvedRules);
  if (environment === 'test') {
    for (const id of [...matchingReadingIds, westernApproval, lifePathApproval]) approved.add(id);
    for (const pair of [...westernPoints.map(point => point + '-' + point), 'sun-moon']) {
      for (const family of ['harmonious', 'tension', 'conjunction']) {
        approved.add('western.synastry-pairs.' + pair + '-' + family);
      }
    }
  }

  function band(tone: Tone) {
    return { tone: tones[tone], band: label('tone/' + tone, locale) ?? tone };
  }
  function check(tone: Tone) {
    return {
      ...band(tone),
      sentence: publicSentence({
        Supportive: c.compatBandSupportLine, Steady: c.compatBandSteadyLine,
        'Take care': c.compatBandCareLine,
      }[tone]),
    };
  }

  const unknown = partners.some(person => person.timePrecision === 'unknown');
  const engine = enabled ? await getVedicEngine() : null;
  const result = engine && !unknown ? engine.computeMatching({ partners: [
    { ...first, role: 'row', consent: true },
    { ...second, role: 'column', consent: true },
  ] }) : null;
  function birthStar(profile: HomeProfile) {
    if (profile.timePrecision === 'unknown') return null;
    const name = engine?.computeFacts(profile).grahas.moon.nakshatra.name;
    return name ? glossaryTerm(name.toLowerCase().replaceAll(' ', '-'), locale) ?? null : null;
  }
  const matched = {
    ...fallback,
    partners: result || unknown
      ? [person(first, birthStar(first)), person(second, birthStar(second))] as const
      : fallback.partners,
  };
  const north = result && 'summary' in result.admin && matchingReadingIds.every(id => approved.has(id))
    ? result.admin : null;
  const projected = north && projectMatching(result, locale);
  const summary = north?.summary;
  const lines = new Map(summary && projected
    ? summary.messages.map((key, index) => [key, publicSentence(projected.user_text[index])])
    : []);
  const lead = [lines.get('understanding'), summary && lines.get(summary.band)]
    .filter((line): line is string => Boolean(line))
    .map(line => kannadaSourceCopy(line, locale));
  const prose = lead.length ? await homePhrasing(
    phrasingPort, profileId, localDate, 'compatibility/' + first.id + '/' + second.id, locale,
  )('overview', lead, { areaLabels: [] }) : null;
  const aiLine = publicSentence(prose?.aiLine);

  const temperament = north && (() => {
    const table: number[][] = kbJson('admin/vedic').resources['vedic/matching/north-profile.yaml'].gana_stars;
    const row = table.findIndex(stars => stars.includes(north.moons.row.star));
    const column = table.findIndex(stars => stars.includes(north.moons.column.star));
    const styles = [c.matchGanaDeva, c.matchGanaManushya, c.matchGanaRakshasa];
    if (!styles[row] || !styles[column]) return null;
    const stylesDiffer = (row === 2 && column !== 2) || (row !== 2 && column === 2);
    const values: Record<string, string> = {
      first: first.name, second: second.name, firstStyle: styles[row], secondStyle: styles[column],
    };
    return {
      heading: stylesDiffer ? c.matchGanaLead : null,
      description: c.matchGanaDescription.replace(/\{(\w+)\}/g, (_, attr: string) => values[attr]),
    };
  })();

  const checks = north ? factors.map((key) => {
    const value = north.factors[key];
    const relief = (key === 'nadi' || key === 'bhakoot') && north.exceptions[key];
    // matching/factors: maximum is supportive, zero invites care unless softened.
    return {
      factor: key,
      ...check(value === north.maxima[key] ? 'Supportive' : value === 0 && !relief ? 'Take care' : 'Steady'),
      ...(key === 'nadi' && { sameNadi: value === 0 }),
      ...(key === 'gana' && temperament && { temperament }),
    };
  }) : [];
  const additional = north?.mars.known ? {
    ...band(north.mars.difference ? 'Take care' : north.mars.balanced ? 'Supportive' : 'Steady'),
    sentence: publicSentence(lines.get('kuja-difference') ?? lines.get('kuja-balance') ?? c.compatMarsSteadyLine),
  } : null;

  const synastry = modules.western && approved.has(westernApproval)
    ? createWesternSynastryEngine(await getSwissEphemeris()).computeFacts({
        a: first, b: second, consent: { a: true, b: true },
      })
    : null;
  type WesternPoint = (typeof westernPoints)[number];
  function westernContact(a: WesternPoint, b: WesternPoint) {
    if (!synastry) return null;
    const contacts = synastry.admin.contacts.filter(contact =>
      (contact.a === a && contact.b === b) || (contact.a === b && contact.b === a));
    const { user_text } = projectWesternSynastry({ admin: { ...synastry.admin, contacts } }, locale, approved);
    return { contacts, sentence: publicSentence(user_text[0]) };
  }
  const western = synastry ? westernPoints.map(point => {
    if (unknown && point === 'moon') return null;
    const contact = westernContact(point, point);
    const aspect = contact?.contacts[0]?.aspect;
    // With no applicable approved contact, this area has a steady baseline.
    return band(contact?.sentence && aspect && aspect in aspectBands
      ? aspectBands[aspect as keyof typeof aspectBands] : 'Steady');
  }) : null;

  function lifePath(profile: HomeProfile) {
    const birthDate = calendarDate({ instantUtc: profile.birthInstantUtc, timeZone: profile.timeZone });
    const path = numerology.computeFacts({ system: 'pythagorean', birthDate }).admin.metrics['life-path']?.value;
    // The engine preserves master paths. Compare their underlying roots here.
    return path != null && path > 9 ? Math.floor(path / 10) + path % 10 : path;
  }
  const paths = modules.numerology && approved.has(lifePathApproval) ? partners.map(lifePath) : [];
  // A shared root supports common ground. Distinct paths have no approved
  // directional pairing table, so treat them as steady.
  const life = paths.length === 2 && paths.every(value => value != null)
    ? band(paths[0] === paths[1] ? 'Supportive' : 'Steady')
    : null;
  const sunMoon = unknown ? null : westernContact('sun', 'moon')?.sentence;
  const ideas = ([
    { kind: 'conversation', sentence: aiLine ?? lines.get('kuja-difference') ?? lines.get('prompt') },
    { kind: 'calendar', sentence: lines.has('prompt') && publicSentence(c.compatCalendarLine) },
    { kind: 'pause', sentence: north?.mars.difference && publicSentence(c.compatPauseLine) },
    { kind: 'sunMoon', sentence: sunMoon },
  ] as const).flatMap(({ kind, sentence }) => sentence ? [{ kind, sentence, ai: kind === 'conversation' && sentence === aiLine }] : []);
  const reading = summary && isTone(summary.tone) ? {
    ...band(summary.tone),
    overview: aiLine ?? (lead.join(' ') || null),
    aiLine,
  } : null;
  if (!reading && !western && !life) return matched;
  return {
    ...matched,
    feed: { ...reading, checks, additional, western, numerology: life, ideas },
  };
}

export type CompatibilityDTO = Awaited<ReturnType<typeof buildCompatibility>>;
