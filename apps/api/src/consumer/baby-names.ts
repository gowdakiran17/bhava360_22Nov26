import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'yaml';
import { calendarDate, resolveBirth } from '@bhava360/core';
import { numerology } from '@bhava360/engine-numerology';
import { createVedicEngine } from '@bhava360/engine-vedic';
import { createSwissEphemeris } from '@bhava360/ephemeris-swiss';
import { catalogue, type Locale } from '@bhava360/i18n';
import type { PhrasingPort } from '@bhava360/ai';
import { homePhrasing } from './home-phrasing';
import { invalid } from './common';
import type { HomeProfile } from './home';

const readingIds = {
  sounds: 'vedic.padas.check-personal-baby-name-pada',
  meanings: 'vedic.padas.check-personal-baby-name-dictionary-hit',
  numbers: 'numerology.pythagorean.check-personal-baby-name-name-root',
} as const;

const judgment =
  /(?:lucky|unlucky|good|bad)|शुभ|अशुभ|भाग्यशाली|अभागा|शगुन|ಶುಭ|ಅಶುಭ|ಅದೃಷ್ಟ/imu;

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
function readKb(path: string) {
  const root = [resolve('kb'), resolve('../../kb')].find((dir) =>
    existsSync(resolve(dir, 'SCHEMA.yaml')),
  );
  if (!root) throw new Error('KB unavailable');
  return readFileSync(resolve(root, path), 'utf8');
}

let syllables: Record<string, string[]> | undefined;
let lexicon: Lexicon | undefined;
let runtime: Promise<ReturnType<typeof createVedicEngine>> | undefined;

export async function buildBabyNames(
  profile: HomeProfile,
  locale: Locale,
  approvedRules: ReadonlySet<string>,
  enabled: boolean,
  environment: string,
  pin: string | null,
  now = new Date(),
  phrasingPort?: PhrasingPort,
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

  const engine = await (runtime ??= createSwissEphemeris()
    .then(createVedicEngine)
    .catch((error) => {
      runtime = undefined;
      throw error;
    }));
  const moon = engine.computeFacts(profile).grahas.moon;
  const copy = catalogue(locale);
  const starId = moon.nakshatra.id.replace('vedic.nakshatras.', '');
  const starKey = ('names' +
    starId.replace(/(?:^|-)([a-z])/g, (_, letter: string) =>
      letter.toUpperCase(),
    )) as keyof typeof copy;
  const star = copy[starKey] ?? moon.nakshatra.name;
  const rashi = copy[`chart${signs[moon.sign - 1]}`];
  const approved = new Set(approvedRules);
  if (environment === 'test') {
    for (const readingId of Object.values(readingIds)) approved.add(readingId);
  }

  const soundTable = approved.has(readingIds.sounds)
    ? (syllables ??= (
        JSON.parse(readKb('dist-json/admin/vedic.json')) as VedicExport
      ).resources['vedic/padas/namakshar.yaml'].syllables)
    : undefined;
  // An unknown birth time uses the engine's noon chart. It cannot confirm a naming sound.
  const sounds =
    timePrecision === 'known' ? (soundTable?.[starId] ?? null) : null;
  const birthDate = calendarDate({ instantUtc: birthInstantUtc, timeZone });
  const numberInput = { system: 'pythagorean', birthDate } as const;
  const showNumbers = approved.has(readingIds.numbers);
  const birthNumber = showNumbers
    ? numerology.computeFacts(numberInput).admin.metrics['life-path'].value
    : null;
  const names =
    sounds && approved.has(readingIds.meanings)
      ? Object.entries(
          (lexicon ??= (
            parse(readKb('checkers/personal-baby-name/name-lexicon.yaml')) as {
              entries: Lexicon;
            }
          ).entries),
        )
          .flatMap(([spelling, { en, kn, hi }]) => {
            const padaIndex = sounds.findIndex((sound) =>
              spelling.toLowerCase().startsWith(sound.toLowerCase()),
            );
            if (padaIndex < 0) return [];
            const nameNumber = showNumbers
              ? numerology.computeFacts({
                  ...numberInput,
                  confirmedLatin: spelling,
                }).admin.metrics.expression.value
              : null;
            return [
              {
                spelling,
                meanings: { en, kn, hi },
                pada: padaIndex + 1,
                nameNumber,
              },
            ];
          })
          .sort((a, b) => a.spelling.localeCompare(b.spelling, 'en'))
      : null;
  const prose = await homePhrasing(
    phrasingPort,
    profileId,
    localDate,
    'baby-names',
    locale,
  )('sounds', sounds ? [copy.namesLiveCustom] : [], { areaLabels: [] });
  const aiLine =
    prose.aiLine && !judgment.test(prose.aiLine) ? prose.aiLine : null;

  return {
    ...meta,
    feed: {
      star,
      pada: moon.pada,
      rashi,
      sounds,
      names,
      birthNumber,
      copy: aiLine ?? (sounds ? copy.namesLiveCustom : null),
      aiLine,
    },
  };
}

export type BabyNamesDTO = Awaited<ReturnType<typeof buildBabyNames>>;
