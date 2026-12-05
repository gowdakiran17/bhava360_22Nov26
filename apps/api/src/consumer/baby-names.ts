import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'yaml';
import { calendarDate, calendarWindow, resolveBirth } from '@bhava360/core';
import { kbJson } from '@bhava360/core/kb-json';
import { catalogue, type Locale } from '@bhava360/i18n';
import type { PhrasingPort } from '@bhava360/ai';
import { invalid } from './common';
import type { HomeProfile } from './home';
import { getVedicEngine } from './runtime';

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
type VedicExport = {
  resources: {
    'vedic/padas/namakshar.yaml': { syllables: Record<string, string[]> };
  };
};
export function namingSounds() {
  return kbJson<VedicExport>('admin/vedic').resources['vedic/padas/namakshar.yaml'].syllables;
}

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
  const starId = (position: Moon) => position.nakshatra.id.replace('vedic.nakshatras.', '');
  function starName(position: Moon) {
    const key = ('names' + starId(position).replace(/(?:^|-)([a-z])/g, (_, letter: string) =>
      letter.toUpperCase())) as keyof typeof copy;
    return copy[key] ?? position.nakshatra.name;
  }
  const approved = new Set(approvedRules);
  if (environment === 'test') {
    for (const readingId of Object.values(readingIds)) approved.add(readingId);
  }

  const table = approved.has(readingIds.sounds) ? namingSounds() : undefined;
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
  const names = approved.has(readingIds.meanings)
    ? Object.entries((lexicon ??= loadLexicon())).map(([spelling, { en, kn, hi }]) => {
        const normalized = spelling.toLowerCase();
        const matches = (sound: string) => normalized.startsWith(sound.toLowerCase());
        const opening = range?.find(matches) ?? null;
        return {
          spelling,
          meanings: { en, kn, hi },
          opening,
          exact: exactSound !== null && matches(exactSound),
          different: dueDate === null && approved.has(readingIds.different) && exactSound !== null && !matches(exactSound),
        };
      })
    : null;

  return {
    ...meta,
    feed: {
      star: starName(moon),
      pada: timePrecision === 'known' ? moon.pada : null,
      rashi: copy[`chart${signs[moon.sign - 1]}`],
      sounds,
      exactSound,
      dueStars: Array.from(dueStars.values()),
      names,
    },
  };
}

export type BabyNamesDTO = Awaited<ReturnType<typeof buildBabyNames>>;
