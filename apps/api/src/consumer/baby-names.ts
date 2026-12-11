import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'yaml';
import { calendarDate, calendarWindow, resolveBirth } from '@bhava360/core';
import { kbJson } from '@bhava360/core/kb-json';
import { nameSoundReport } from './baby-name-vedic';
import { computeNameReport, isMasterNumber, namePairing, numerology, previewNumerologyName, UnsupportedNameCharacter } from '@bhava360/engine-numerology';
import { catalogue, type Locale } from '@bhava360/i18n';
import type { PhrasingPort } from '@bhava360/ai';
import { ApiError, invalid } from './common';
import type { HomeProfile } from './home';
import { getVedicEngine } from './runtime';
import { namingSounds } from './naming-sounds';
import { loadNameSuggestions } from './baby-names-data';

const readingIds = {
  sounds: 'vedic.padas.check-personal-baby-name-pada',
  meanings: 'vedic.padas.check-personal-baby-name-dictionary-hit',
  different: 'vedic.padas.check-personal-baby-name-different-sound',
} as const;

const signs = [
  'Aries',
  'Taurus',
  'Gemini',
  'Cancer',
  'Leo',
  'Virgo',
  'Libra',
  'Scorpio',
  'Sagittarius',
  'Capricorn',
  'Aquarius',
  'Pisces',
] as const;

type Lexicon = Record<string, Partial<Record<Locale, string>>>;
function loadLexicon(): Lexicon {
  const root = [resolve('kb'), resolve('../../kb')].find((dir) =>
    existsSync(resolve(dir, 'SCHEMA.yaml')),
  );
  if (!root) throw new Error('KB unavailable');
  const yaml = readFileSync(
    resolve(root, 'checkers/personal-baby-name/name-lexicon.yaml'),
    'utf8',
  );
  return (parse(yaml) as { entries: Lexicon }).entries;
}

let lexicon: Lexicon | undefined;

export const babyNameNumerologyRule = 'numerology.pythagorean.check-personal-baby-name-name-root';

const starId = (position: { nakshatra: { id: string } }) =>
  position.nakshatra.id.replace('vedic.nakshatras.', '');

function soundTable(approved: ReadonlySet<string>, environment: string) {
  return approved.has(readingIds.sounds) || environment === 'test' ? namingSounds() : undefined;
}

const suggestions = new Map(loadNameSuggestions().map(row => [row.name.toLowerCase(), row]));

function startingTokens(key: string, tokens: string[]) {
  const explicit = suggestions.get(key);
  if (explicit) return explicit.sounds;
  const matches = tokens.filter(token => key.startsWith(token.toLowerCase()));
  const longest = Math.max(...matches.map(token => token.length));
  return matches.filter(token => token.length === longest);
}

// Keep only attested catalog spellings. Apply one common Romanization swap
// at a time so the checker does not coin names or string together changes.
const spellingSwaps = [['th', 't'], ['sh', 's'], ['ee', 'i'], ['v', 'w'], ['aa', 'a']];
function catalogSpellings(key: string) {
  const matches = new Set<string>();
  for (const [first, second] of spellingSwaps) {
    for (const [from, to] of [[first, second], [second, first]]) {
      for (let i = key.indexOf(from); i !== -1; i = key.indexOf(from, i + from.length)) {
        const candidate = key.slice(0, i) + to + key.slice(i + from.length);
        const entry = suggestions.get(candidate);
        if (entry && candidate !== key) matches.add(entry.name);
      }
    }
  }
  return [...matches].slice(0, 3);
}

function lifePath(profile: HomeProfile) {
  const birthDate = calendarDate({ instantUtc: profile.birthInstantUtc, timeZone: profile.timeZone });
  return numerology.computeFacts({ system: 'pythagorean', birthDate }).admin.metrics['life-path'].value;
}

function expression(confirmedLatin: string) {
  if (!/^[A-Za-z .’'-]+$/.test(confirmedLatin) || !/[A-Za-z]/.test(confirmedLatin)) return null;
  return numerology.computeFacts({ system: 'pythagorean', confirmedLatin }).admin.metrics.expression.value;
}

const catalogNumbers = new Map<string, number | null>();
const fitsLifePath = (name: number | null, life: number | null) => name !== null && name === life;

export class UnreadableBabyName extends ApiError {
  constructor(readonly character?: string) {
    super(422, 'namesCheckUnreadable');
  }
}

function nameSpelling(input: string) {
  const scriptEntry = loadNameSuggestions().find(row => row.scriptForms?.includes(input));
  if (scriptEntry) return { spelling: scriptEntry.name, scriptEntry };
  const script = /\p{Script=Kannada}/u.test(input) ? 'kn'
    : /\p{Script=Devanagari}/u.test(input) ? 'hi' : null;
  if (!script) {
    const character = [...input].find(c => !/[A-Za-z .’'-]/.test(c));
    if (character) throw new UnreadableBabyName(character);
    return { spelling: input };
  }
  try {
    const { spelling } = previewNumerologyName(input, script);
    return { spelling: spelling.toLowerCase().replace(/\b[a-z]/g, letter => letter.toUpperCase()) };
  } catch (error) {
    if (error instanceof UnsupportedNameCharacter) throw new UnreadableBabyName(error.character);
    if (error instanceof RangeError) throw new UnreadableBabyName();
    throw error;
  }
}

export async function checkBabyName(
  profile: HomeProfile,
  approved: ReadonlySet<string>,
  enabled: boolean,
  environment: string,
  body: { name?: unknown; pada?: unknown },
  approvedText?: string,
  locale: Locale = 'en',
) {
  const { name, pada } = body;
  if (typeof name !== 'string' || name.length > 100
    || (pada !== undefined && (typeof pada !== 'number' || !Number.isInteger(pada) || pada < 1 || pada > 4)))
    return invalid();
  const profileId = profile.id;
  if (!enabled) return { profileId, check: null };
  const typed = name.trim().normalize('NFC').replace(/\p{White_Space}+/gu, ' ');
  if (!/^\p{L}/u.test(typed)) throw new UnreadableBabyName([...typed][0]);
  const { spelling, scriptEntry } = nameSpelling(typed);
  const table = soundTable(approved, environment);
  const engine = table ? await getVedicEngine() : undefined;
  const moon = engine?.computeFacts(profile).grahas.moon;
  const starSounds = moon && table?.[starId(moon)];
  const selectedPada = profile.timePrecision === 'known' ? moon?.pada : pada;
  const sound = selectedPada === undefined ? null : starSounds?.[selectedPada - 1] ?? null;
  const numbers = computeNameReport(spelling, calendarDate({
    instantUtc: profile.birthInstantUtc, timeZone: profile.timeZone,
  }));
  const nameNumber = numbers.expression.value;
  const lifePathNumber = numbers.lifePath.value;
  const fitsNumerology = fitsLifePath(nameNumber, lifePathNumber);
  const soundKey = spelling.toLowerCase();
  const catalogEntry = scriptEntry ?? suggestions.get(soundKey);
  const tokens = catalogEntry?.sounds ?? (table && /^[a-z]/.test(soundKey)
    ? startingTokens(soundKey, [...new Set(Object.values(table).flat())]) : []);
  // A catalog script form is not a confirmation of how this Latin input is pronounced.
  const soundAlike = !scriptEntry && /^[tdns]/.test(soundKey);
  const soundMatch = sound && (catalogEntry || /^[a-z]/.test(soundKey))
    ? tokens.includes(sound) && !soundAlike : null;
  const timing = moon && engine && profile.timePrecision !== 'unknown'
    ? { ...engine.computeMoonPadaWindow(profile)!, birth: profile.birthInstantUtc, timeZone: profile.timeZone } : null;
  const vedic = moon && table && {
    ...nameSoundReport(table, moon.nakshatra, moon.sign, profile.timePrecision === 'unknown' ? null : moon.pada,
      tokens, soundAlike, locale),
    timing,
    timeKnown: profile.timePrecision !== 'unknown',
  };
  const { rules } = kbJson<{ rules: Record<string, { rule: {
    report_text?: Partial<Record<Locale, string>>;
    pairing_text?: Record<string, Partial<Record<Locale, string>>>;
  } }> }>('admin/numerology');
  const theme = (value: number | null) => value === null || isMasterNumber(value) ? null :
    rules['numerology.pythagorean.root-' + value]?.rule.report_text?.[locale] ?? null;
  const pairingCopy = rules['numerology.ank-jyotish.check-personal-baby-name-ruler-compatibility']?.rule.pairing_text;
  const spellings = catalogSpellings(soundKey).map(value => {
    const number = expression(value);
    return { spelling: value, number, pairing: number !== null && lifePathNumber !== null
      ? namePairing(lifePathNumber, number) : null };
  });
  return { profileId, check: {
    sound, soundMatch, nameNumber, lifePathNumber, fitsNumerology,
    ...(spelling !== typed ? { checkedAs: spelling } : {}),
    reflection: fitsNumerology && !numbers.lifePathPairing?.masterPending ? approvedText : undefined,
    report: {
      vedic: vedic ?? null,
      numbers,
      spellings,
      pairingText: {
        supportive: pairingCopy?.supportive?.[locale] ?? null,
        steady: pairingCopy?.steady?.[locale] ?? null,
        care: pairingCopy?.care?.[locale] ?? null,
      },
      themes: {
        expression: theme(nameNumber), lifePath: theme(lifePathNumber),
        vowels: theme(numbers.vowels.value), consonants: theme(numbers.consonants.value),
      },
    },
  } };
}

export type BabyNameCheckDTO = Awaited<ReturnType<typeof checkBabyName>>;

export async function buildBabyNames(
  profile: HomeProfile,
  locale: Locale,
  approvedRules: ReadonlySet<string>,
  enabled: boolean,
  environment: string,
  pin: string | null,
  now = new Date(),
  _phrasingPort?: PhrasingPort,
  dueDate: string | null = null,
) {
  const {
    id: profileId,
    name,
    city,
    timeZone,
    birthInstantUtc,
    timePrecision,
  } = profile;
  let instantUtc = now.toISOString();
  if (pin !== null) {
    if (environment !== 'test' || !/^\d{4}-\d{2}-\d{2}$/.test(pin))
      return invalid();
    try {
      instantUtc = resolveBirth(pin, '12:00', timeZone);
    } catch {
      return invalid();
    }
  }
  const localDate = calendarDate({ instantUtc, timeZone });
  const meta = {
    profileId,
    name,
    city,
    timeZone,
    birthInstantUtc,
    timePrecision,
    instantUtc,
    localDate,
  };
  if (!enabled) return { ...meta, feed: null };

  const engine = await getVedicEngine();
  const moon = engine.computeFacts(profile).grahas.moon;
  const copy = catalogue(locale);
  type Moon = typeof moon;
  function starName(position: Moon) {
    const key = ('names' + starId(position).replace(/(?:^|-)([a-z])/g, (_, letter: string) =>
      letter.toUpperCase())) as keyof typeof copy;
    return copy[key] ?? position.nakshatra.name;
  }
  const approved = new Set(approvedRules);
  if (environment === 'test') {
    for (const readingId of Object.values(readingIds)) approved.add(readingId);
  }

  const table = soundTable(approved, environment);
  const sounds = table?.[starId(moon)] ?? null;
  const exactSound = timePrecision === 'known' ? sounds?.[moon.pada - 1] ?? null : null;
  const dueStars = new Map<string, { star: string; sounds: string[] }>();
  if (dueDate !== null) {
    try {
      const { startUtc, endUtc } = calendarWindow(dueDate, 'day', timeZone);
      // A pada lasts longer than these three-hour intervals. Include the end
      // of the civil day so a short first or final portion is also represented.
      const last = Date.parse(endUtc) - 1;
      const step = 3 * 60 * 60 * 1000;
      for (let at = Date.parse(startUtc); ; at = Math.min(at + step, last)) {
        const position = engine.computeFacts({
          ...profile, timePrecision: 'known', birthInstantUtc: new Date(at).toISOString(),
        }).grahas.moon;
        const id = starId(position);
        const sound = table?.[id]?.[position.pada - 1];
        if (sound) {
          const entry = dueStars.get(id) ?? { star: starName(position), sounds: [] };
          if (!entry.sounds.includes(sound)) entry.sounds.push(sound);
          dueStars.set(id, entry);
        }
        if (at === last) break;
      }
    } catch {
      return invalid();
    }
  }
  const range = dueDate === null ? sounds : Array.from(dueStars.values()).flatMap(row => row.sounds);
  const lifePathNumber = lifePath(profile);
  function projectNames() {
    const definitions = Object.entries((lexicon ??= loadLexicon()));
    const rows = new Map(definitions.map(([name, meanings]) => [
      name.toLowerCase(), { name, meanings },
    ]));
    for (const [key, { name, meaning }] of suggestions) {
      if (!rows.has(key)) rows.set(key, { name, meanings: { en: meaning } });
    }
    return Array.from(rows, ([key, { name: spelling, meanings: { en, kn, hi } }]) => {
      const suggestion = suggestions.get(key);
      const startsWith = (sound: string) => key.startsWith(sound.toLowerCase());
      const sounds = table && suggestion ? suggestion.sounds : [];
      const matches = (sound: string) => suggestion ? sounds.includes(sound) : startsWith(sound);
      if (!catalogNumbers.has(key)) catalogNumbers.set(key, expression(spelling));
      const nameNumber = catalogNumbers.get(key) ?? null;
      return {
        spelling,
        meanings: { en, kn, hi },
        sounds,
        gender: suggestion?.gender,
        origin: suggestion?.origin,
        nameNumber,
        fitsNumerology: fitsLifePath(nameNumber, lifePathNumber),
        // Due-date browsing retains the existing Roman spelling lookup.
        opening: range?.find(dueDate === null ? matches : startsWith) ?? null,
        exact: exactSound !== null && matches(exactSound),
        different: dueDate === null && approved.has(readingIds.different) && exactSound !== null && !matches(exactSound),
      };
    });
  }
  const names = approved.has(readingIds.meanings) ? projectNames() : null;

  return {
    ...meta,
    feed: {
      star: starName(moon),
      pada: timePrecision === 'known' ? moon.pada : null,
      rashi: copy[`chart${signs[moon.sign - 1]}`],
      sounds,
      exactSound,
      lifePathNumber,
      dueStars: Array.from(dueStars.values()),
      names,
    },
  };
}

export type BabyNamesDTO = Awaited<ReturnType<typeof buildBabyNames>>;
