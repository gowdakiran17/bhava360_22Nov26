import { localizedList } from '@bhava360/core';
import type {
  createVedicTransitAreaEngine,
  NatalMatch,
} from '@bhava360/engine-vedic';
import {
  glossaryTerm,
  label,
  message,
  reading,
  type Locale,
} from './period-copy';
import { rules } from './signal-catalogue';
import type { SystemTone, Signal } from './signals';
type Transits = ReturnType<
  ReturnType<typeof createVedicTransitAreaEngine>['computeFacts']
>;
type Contact = Transits['natalLinks'][number];
type HomeAudience = 'consumer' | 'inspector';
const pace = (body: string) =>
  ['jupiter', 'saturn', 'rahu', 'ketu'].includes(body)
    ? 0
    : body === 'moon'
      ? 2
      : 1;
const overlaps = (a: Contact, b: { startUtc: string; endUtc: string }) =>
  Date.parse(a.startUtc) < Date.parse(b.endUtc) &&
  Date.parse(b.startUtc) < Date.parse(a.endUtc);
function template(key: string, locale: Locale, slots: Record<string, string>) {
  return message('modules/home/composer.yaml#messages/' + key, locale).replace(
    /\{(\w+)\}/g,
    (_, k: string) => slots[k],
  );
}
const noun = (area: string, locale: Locale) =>
  message(
    'modules/home/copy.yaml#messages/' +
      (locale === 'hi' && area === 'money'
        ? 'home-money-postposition'
        : 'area-noun-' + area),
    locale,
  );
const planet = (body: string, locale: Locale) =>
  label(
    'modules/home/composer.yaml#planet-forms/' + body + '/nominative',
    locale,
  ) ?? glossaryTerm(body, locale);
export function homeSentences(text: string, locale: Locale) {
  return Array.from(
    new Intl.Segmenter(locale, { granularity: 'sentence' }).segment(text),
    (s) => s.segment.trim(),
  ).filter(Boolean);
}
const bodies = [
  'sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn',
  'rahu', 'ketu', 'uranus', 'neptune', 'pluto',
];

const zodiacSigns = [
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
];

function astrologyNamePattern(locale: Locale) {
  const labels = bodies.flatMap((body) => [
    body,
    glossaryTerm(body, locale),
    planet(body, locale),
    label('modules/home/composer.yaml#planet-forms/' + body + '/genitive', locale),
  ]);
  for (const sign of zodiacSigns) labels.push(sign, glossaryTerm(sign, locale));
  if (locale === 'kn') labels.push('ಚಂದ್ರನು', 'ಸೂರ್ಯನು', 'ಬೃಹಸ್ಪತಿ', 'ಕುಜ');
  if (locale === 'hi') labels.push('चंद्रमा', 'चन्द्र', 'चन्द्रमा', 'बृहस्पति', 'कुज');
  const escaped = [...new Set(labels)].flatMap((name) =>
    name ? [name.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&')] : [],
  );
  return new RegExp(
    '(?<![\\p{L}\\p{M}])(?:' + escaped.join('|') + ')(?![\\p{L}\\p{M}])',
    'iu',
  );
}

const astrologyNames = {
  en: astrologyNamePattern('en'),
  kn: astrologyNamePattern('kn'),
  hi: astrologyNamePattern('hi'),
};
const technicalReasoning =
  /\b(?:transits?|natal|grahas?|chapter (?:ruler|lord)|sign of your|birth placement|birth star|ruling this star|zodiac)\b|ಸಂಚಾರ|ಸಂಚರಿ|ಜನ್ಮಕಾಲ|ಜನ್ಮ ಜಾತಕ|ಜನ್ಮ ನಕ್ಷತ್ರ|ರಾಶಿ|ಅಧಿಪತಿ|गोचर|जन्म[ -]कुंडली|जन्म नक्षत्र|अवधि के स्वामी/iu;

export function hasHomeTechnicalCopy(text: string, locale: Locale) {
  const normalized = text.normalize('NFC');
  return technicalReasoning.test(normalized) || astrologyNames[locale].test(normalized);
}

export function homePublicSentences(text: string, locale: Locale) {
  return homeSentences(text, locale).filter((sentence) => !hasHomeTechnicalCopy(sentence, locale));
}

/** Reserve complete localized sentences in one visible period. */
export function homeCopySelection(locale: Locale, audience: HomeAudience = 'inspector') {
  const split = audience === 'consumer' ? homePublicSentences : homeSentences;
  const seen = new Set<string>();
  return (text?: string | null) => {
    const fresh = split(text ?? '', locale).filter((sentence) => {
      const key = sentence
        .normalize('NFC')
        .replace(/\s+/gu, ' ')
        .toLocaleLowerCase(locale);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return fresh.join(' ') || null;
  };
}
export function homeSignals(period: Signal[], extras: Signal[]) {
  // Preserve daily strip/window events even when their reading ID recurs on another day.
  const seen = new Set(period.map((s) => s.readingId));
  return [
    ...period,
    ...extras.filter((s) => {
      if (!s.readingId) return true;
      if (seen.has(s.readingId)) return false;
      seen.add(s.readingId);
      return true;
    }),
  ];
}
export function homeContent(
  transits: Transits,
  natal: NatalMatch[],
  approved: ReadonlySet<string>,
  locale: Locale,
  audience: HomeAudience = 'inspector',
  moonHeadlineArea?: string,
  take = homeCopySelection(locale, audience),
  dailyReasons = false,
) {
  const whyCopy = (area: string, movers: string[], row = false) => {
    const slots = { area: noun(area, locale) };
    return audience === 'consumer'
      ? template(row ? 'home-area-row-why-plain' : 'home-area-why-plain', locale, slots)
      : template('home-area-why', locale, { ...slots, movers: localizedList(movers, locale) });
  };
  const text = (id: string) =>
    approved.has(id) ? reading('vedic', id, locale) : undefined;

  const chapterContacts = transits.dashaLinks.filter((contact) =>
    contact.levels.some((level) => level !== 'pratyantar'),
  );
  const ranked = transits.areas.map((a) => {
    const qualified = (c: Transits['areas'][number]['support'][number]) =>
      rules[c.rule]?.rule.life_areas.includes(a.area);
    const support = a.support.filter(qualified),
      caution = a.challenge.filter(qualified);
    const net = support.length - caution.length;
    const tone: SystemTone | null = !(support.length + caution.length)
      ? null
      : net > 0
        ? 'Supportive'
        : net < 0
          ? 'Take care'
          : 'Steady';
    const boosted = (c: (typeof support)[number]) =>
      c.reasons.includes('double-transit') ||
      chapterContacts.some((d) => d.body === c.body && overlaps(d, c));
    const chips = [...support, ...caution]
      .filter((c) => text(c.rule))
      .sort(
        (a, b) =>
          pace(a.body) - pace(b.body) ||
          Number(b.reference === 'moon') - Number(a.reference === 'moon') ||
          Number(boosted(b)) - Number(boosted(a)) ||
          a.rule.localeCompare(b.rule) ||
          a.startUtc.localeCompare(b.startUtc),
      );
    const matches = natal.filter(
      (n) => n.lifeAreas.includes(a.area) && text(n.ruleId),
    );
    const chapter = matches
      .filter((n) => n.factor === 'chapter-lord')
      .sort(
        (a, b) =>
          Number(b.evidence.includes('antar')) -
          Number(a.evidence.includes('antar')),
      );
    const contactTargets = new Set<string>(
      chapterContacts.map((c) => c.target),
    );
    const anchor = matches
      .filter((n) => n.factor === 'placement' || n.factor === 'house-lord')
      .sort(
        (a, b) =>
          Number(contactTargets.has(b.evidence[0])) -
            Number(contactTargets.has(a.evidence[0])) ||
          Number(b.factor === 'placement') - Number(a.factor === 'placement') ||
          a.ruleId.localeCompare(b.ruleId),
      );
    const movers = [...new Set(chips.map((c) => c.body))]
      .slice(0, 2)
      .flatMap((g) => planet(g, locale) ?? []);
    const why = movers.length
      ? whyCopy(a.area, movers, true)
      : null;
    return {
      area: a.area,
      net,
      supportCount: support.length,
      tone,
      groups: [
        chapter.map((n) => n.ruleId),
        chips.map((c) => c.rule),
        anchor.map((n) => n.ruleId),
      ],
      why,
      chips,
    };
  });
  const candidates = [...chapterContacts, ...transits.natalLinks].filter(
    (c) => approved.has(c.rule) && c.body !== c.target,
  );
  const forContact = (c: Contact) =>
    ranked.find((a) =>
      a.chips.some((chip) => chip.body === c.body && overlaps(c, chip)),
    )?.area ?? rules[c.rule]?.rule.life_areas[0];
  const contact = candidates.sort(
    (a, b) =>
      Number('levels' in b) - Number('levels' in a) ||
      Number(!!ranked.find((x) => x.chips.some((c) => c.body === b.body))) -
        Number(!!ranked.find((x) => x.chips.some((c) => c.body === a.body))) ||
      pace(a.body) - pace(b.body) ||
      a.body.localeCompare(b.body) ||
      a.target.localeCompare(b.target),
  )[0];
  const area = contact && forContact(contact),
    mover = contact && planet(contact.body, locale),
    target = contact && planet(contact.target, locale);
  const contactLine =
    audience === 'inspector' && area && mover && target
      ? template(
          'levels' in contact ? 'home-chapter-contact' : 'home-natal-contact',
          locale,
          { area: noun(area, locale), mover, target },
        )
      : null;
  const whyArea = area ?? moonHeadlineArea;
  const whyMover = mover ?? (moonHeadlineArea && planet('moon', locale));
  const why =
    !dailyReasons && whyArea && whyMover
      ? take(whyCopy(whyArea, [whyMover]))
      : null;
  // Some catalogue lines change the opening clause but give exactly the same advice.
  const usedAdvice = new Set<string>();
  const split = audience === 'consumer' ? homePublicSentences : homeSentences;
  function nextReading(ids: string[]) {
    for (const id of ids) {
      const first = split(text(id) ?? '', locale)[0];
      const clauses = first?.split(', ');
      const advice = clauses && clauses.length > 1 ? clauses.at(-1) : undefined;
      if (advice && usedAdvice.has(advice)) continue;
      const fresh = take(first);
      if (fresh) {
        if (advice) usedAdvice.add(advice);
        return fresh;
      }
    }
    return null;
  }
  const areas = ranked.map((r) => ({
    area: r.area,
    tone: r.tone,
    text: r.groups.map(nextReading).filter(Boolean).join(' ') || null,
    why: dailyReasons ? null : take(r.why),
  }));
  // A multi-area rule may describe its other topic in the actual sentence.
  // Keep the extra example only when its catalogue scope is unambiguous.
  const spareRows = area ? ranked.filter((r) => r.area === area) : ranked;
  const spare = nextReading(
    spareRows.flatMap((r) =>
      r.chips
        .filter((c) => !area || rules[c.rule].rule.life_areas.length === 1)
        .map((c) => c.rule),
    ),
  );
  if (dailyReasons) {
    for (const [index, row] of ranked.entries())
      areas[index].why = nextReading(row.chips.map(chip => chip.rule));
  }
  const dailyWhy = dailyReasons
    ? nextReading(spareRows.flatMap(row => row.chips.map(chip => chip.rule)))
    : why;
  const strongest = ranked
    .filter((a) => a.supportCount && a.chips.length)
    .sort((a, b) => b.net - a.net || b.supportCount - a.supportCount)[0];
  return {
    areas,
    contactLine: take(contactLine),
    why: dailyWhy,
    spare,
    bestFocus: strongest
      ? template('home-best-focus', locale, {
          area: noun(strongest.area, locale),
        })
      : null,
    antarThemes: natal
      .filter(
        (n) => n.factor === 'chapter-lord' && n.evidence.includes('antar'),
      )
      .flatMap((n) => text(n.ruleId) ?? []),
  };
}
export function homeStar(
  ruler: string,
  direction: string | null,
  approved: ReadonlySet<string>,
  locale: Locale,
  audience: HomeAudience = 'inspector',
) {
  const id = 'vedic.star-readings.lord-' + ruler;
  const reflection = approved.has(id) && reading('vedic', id, locale);
  if (!reflection || !direction) return null;
  if (audience === 'consumer')
    return template('home-star-' + direction + '-plain', locale, { reflection });
  const name =
    ruler === 'sun' || ruler === 'moon'
      ? message(
          'modules/home/copy.yaml#messages/home-star-ruler-' + ruler,
          locale,
        )
      : planet(ruler, locale);
  return name
    ? template('home-star-' + direction, locale, { ruler: name, reflection })
    : null;
}
