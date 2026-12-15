import { clockFormatter } from '@bhava360/i18n';
import { calendarDate, calendarWindow, resolveBirth } from '@bhava360/core';
import type { NatalMatch, VedicFacts } from '@bhava360/engine-vedic';
import {
  fromVedicNatalReadings,
  glossaryTerm,
  homeSentences,
  label,
  reading,
  validPhrasing,
} from '@bhava360/interpretation';
import type { PhrasingPort } from '@bhava360/ai';
import { catalogue, type Locale } from '@bhava360/i18n';
import { invalid } from './common';
import type { HomeProfile } from './home';
import { homePhrasing } from './home-phrasing';
import { kannadaSourceCopy } from './kannada-source-copy';
import { getVedicEngine, getVedicNatalReadingEngine } from './runtime';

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
const planets = [
  'Sun',
  'Moon',
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
  'Rahu',
  'Ketu',
] as const;
const strengthHouses = [11, 6, 9] as const;
const dignityTones = {
  'own-sign': 'Supportive',
  'exaltation-peak': 'Supportive',
  'exaltation-sign': 'Supportive',
  moolatrikona: 'Supportive',
  'adhi-mitra': 'Supportive',
  mitra: 'Supportive',
  sama: 'Steady',
  shatru: 'Take care',
  'adhi-shatru': 'Take care',
  'debilitation-sign': 'Take care',
} as const;
const dignityKeys = {
  Supportive: 'chartPlanetToneSupportive',
  Steady: 'chartPlanetToneSteady',
  'Take care': 'chartPlanetToneTakeCare',
} as const;

export function publicDignity(label: string | null | undefined) {
  const tone = label && Object.hasOwn(dignityTones, label)
    ? dignityTones[label as keyof typeof dignityTones]
    : null;
  return { tone, key: tone ? dignityKeys[tone] : null };
}

export async function buildChart(
  profile: HomeProfile,
  locale: Locale,
  approvedRules: ReadonlySet<string>,
  enabled: boolean,
  environment: string,
  pin: string | null,
  now = new Date(),
  phrasingPort?: PhrasingPort,
) {
  const { timeZone, latitude, longitude, birthInstantUtc, timePrecision } =
    profile;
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
  const birth = new Date(birthInstantUtc);
  const birthDate = new Intl.DateTimeFormat(
    locale === 'en' ? 'en-GB' : locale,
    {
      day: 'numeric',
      month: locale === 'en' ? 'short' : 'long',
      year: 'numeric',
      timeZone,
    },
  ).format(birth);
  const birthTime =
    timePrecision === 'unknown'
      ? null
      : clockFormatter(locale, { timeZone }).format(birth);
  const meta = {
    profileId: profile.id,
    name: profile.name,
    city: profile.city,
    timeZone,
    localDate,
    birthDate,
    birthTime,
  };
  if (!enabled) return { ...meta, chart: null };

  const [chartEngine, matcher] = await Promise.all([
    getVedicEngine(),
    getVedicNatalReadingEngine(),
  ]);
  const natal = {
    latitude,
    longitude,
    timeZone,
    birthInstantUtc,
    timePrecision,
  };
  const facts = chartEngine.computeFacts(natal);
  const { public: strengths, admin: { dignity } } = chartEngine.computeStrength({
    ...natal,
    periodInstantUtc: instantUtc,
  });
  const matches = matcher.computeFacts(natal, []);
  const navamsaMatches = matcher.computeNavamsa(facts);
  const approved = new Set(approvedRules);
  if (environment === 'test') {
    const { signals } = fromVedicNatalReadings(
      [...matches, ...navamsaMatches],
      calendarWindow(localDate, 'day', timeZone),
      timePrecision,
    );
    for (const { readingId } of signals) if (readingId) approved.add(readingId);
  }
  function text(match?: Pick<NatalMatch, 'ruleId'>, accepts = (_line: string) => true) {
    if (!match || !approved.has(match.ruleId)) return null;
    return (
      homeSentences(reading('vedic', match.ruleId, locale) ?? '', locale).find(
        (line) =>
          (locale !== 'en' || /\b(?:may|can)\b/i.test(line)) &&
          validPhrasing(line, line, locale, []) && accepts(line),
      ) ?? null
    );
  }
  const houseLord = (house: number) =>
    matches.find(
      (m) =>
        m.factor === 'house-lord' &&
        m.ruleId.startsWith(`vedic.house-lords.lord-${house}-in-house-`),
    );
  const name = (key: string) =>
    label('vedic/planets/catalog.yaml#grahas/' + key, locale) ??
    glossaryTerm(key, locale) ??
    null;
  function sign(number: number) {
    const key = signs[number - 1];
    const slug = key.toLowerCase();
    return {
      number,
      key,
      name:
        label('vedic/signs/catalog.yaml#signs/' + slug, locale) ??
        glossaryTerm(slug, locale) ??
        null,
    };
  }
  function position(p: NonNullable<VedicFacts['lagna']>) {
    return {
      sign: sign(p.sign),
      house: p.house,
      nakshatra:
        glossaryTerm(p.nakshatra.id.split('.').at(-1)!, locale) ?? null,
      pada: p.pada,
    };
  }
  const timeline = timePrecision === 'unknown'
    ? [] : chartEngine.computeVimshottari(natal).timeline ?? [];
  const at = Date.parse(instantUtc);
  const contains = (period: { startUtc: string; endUtc: string }) =>
    Date.parse(period.startUtc) <= at && at < Date.parse(period.endUtc);
  const active = timeline.findIndex(contains);
  const major = timeline[active];
  const minor = major?.children?.find(contains);
  const placementOpenings = new Set<string>();
  const opening = (line: string) => line.split(/[,،]/, 1)[0].trim().toLocaleLowerCase(locale);
  const placements = planets.map((key) => {
    const id = key.toLowerCase() as keyof VedicFacts['grahas'];
    const p = facts.grahas[id];
    const line = text(
      matches.find((m) => m.factor === 'placement' && m.evidence[0] === id),
      candidate => !placementOpenings.has(opening(candidate)),
    );
    if (line) placementOpenings.add(opening(line));
    return {
      ...position(p),
      key,
      name: name(id),
      dignity: publicDignity(dignity[id]),
      retrograde: p.retrograde,
      activeMain: major?.lord === id,
      activeSub: minor?.lord === id,
      text: line,
    };
  });
  const lagna = facts.lagna ? position(facts.lagna) : null;
  const houses = lagna
    ? signs.map((_, index) => ({
        sign: sign(index + 1),
        number: ((index + 1 - lagna.sign.number + 12) % 12) + 1,
      }))
    : [];
  function division(key: 'D4' | 'D7' | 'D9' | 'D10', interpretation: string | null = null) {
    const varga = facts.vargas[key];
    if (!varga || varga.read_access === 'held') return null;
    if (key !== 'D9') {
      const ids = matcher.divisionRules(facts, key);
      if (environment === 'test') ids.forEach(id => approved.add(id));
      const lines = ids.map(ruleId => text({ ruleId })).filter(Boolean);
      interpretation = [...new Set(lines)].slice(0, 2).join(' ') || null;
    }
    const rising = timePrecision === 'unknown' ? null : varga.positions.lagna?.interpretationSign;
    return {
      ...(rising ? { rising: sign(rising) } : {}),
      houses: signs.map((_, index) => ({
        sign: sign(index + 1),
        number: rising ? ((index + 1 - rising + 12) % 12) + 1 : null,
      })),
      placements: placements.map(p => {
        const point = varga.positions[p.key.toLowerCase() as keyof VedicFacts['grahas']];
        return { key: p.key, name: p.name, sign: sign(point.sign), house: point.house, retrograde: p.retrograde };
      }),
      text: interpretation,
    };
  }
  const navamsa = division('D9', [...new Set(navamsaMatches.flatMap(match => text(match) ?? []))].join(' ') || null);
  const ruler = (house: number) =>
    placements.find(
      (p) => p.key.toLowerCase() === houseLord(house)?.evidence[0],
    ) ?? null;
  const careerRuler = ruler(10);
  const identityCopy = (line: string | null) => line && kannadaSourceCopy(line, locale);
  const identity = {
    rising: identityCopy(text(houseLord(1))),
    moon: identityCopy(text(matches.find((m) => m.factor === 'birth-star'))),
    sun: identityCopy(placements.find((p) => p.key === 'Sun')!.text),
  };
  const identityLines = [
    ...new Set(Object.values(identity).flatMap((line) => line ?? [])),
  ];
  const { aiLine } = await homePhrasing(
    phrasingPort,
    profile.id,
    localDate,
    'chart',
    locale,
  )('identity', identityLines, {
    firstName: profile.name.trim().split(/\s+/)[0],
    areaLabels: [],
  });

  // The overview shows major periods only. Nested periods and calculation evidence stay internal.
  const start = Math.max(0, active - 1);
  const periods =
    active < 0
      ? []
      : timeline.slice(start, start + 4).map((period, index) => ({
          lord: name(period.lord),
          start: period.startUtc,
          end: period.endUtc,
          current: start + index === active,
          text: text({ ruleId: 'vedic.dashas-vimshottari.' + period.lord + '-maha' }),
        }));

  return {
    ...meta,
    chart: {
      lagna,
      navamsa,
      careerDivision: division('D10'),
      homeDivision: division('D4'),
      childrenDivision: division('D7'),
      houses: houses.map(house => {
        const lord = ruler(house.number);
        return {
          ...house,
          ruler: lord && { name: lord.name, sign: lord.sign, house: lord.house },
          text: text(houseLord(house.number)),
          tone: strengths.houses?.[house.number - 1]?.tone ?? null,
        };
      }),
      placements,
      identity: { ...identity, aiLine },
      strengths: strengthHouses.map((house) => {
        const tone = strengths.houses?.[house - 1]?.tone ?? null;
        const strength =
          tone && (tone === 'Supportive' ? catalogue(locale).supportive : catalogue(locale).steady);
        const line =
          text(houseLord(house)) ??
          placements.find((p) => p.house === house && p.text)?.text ??
          null;
        return { house, tone, label: strength || null, text: line };
      }),
      venusRulesChart: ruler(1)?.key === 'Venus',
      career: {
        ruler: careerRuler && {
          name: careerRuler.name,
          sign: careerRuler.sign,
          house: careerRuler.house,
        },
        text: text(houseLord(10)),
      },
      periods,
    },
  };
}

export type ChartDTO = Awaited<ReturnType<typeof buildChart>>;
