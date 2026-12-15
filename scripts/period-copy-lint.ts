import { homeWording } from '../packages/interpretation/src/home-wording';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { label } from '../packages/interpretation/src/period-copy';
import { isEntry, root, views, locales, type Locale } from './period-views';

const shared = [
  ['AI marker', /✦/u],
  [
    'fear wording',
    /\b(?:bad|danger(?:ous)?|doom(?:ed)?|malefics?|weak(?:ly)?|maraka|disaster|fatal|curs(?:e|ed)|death|unlucky|bad luck|naidhana)\b/iu,
  ],
  [
    'technical term',
    /\b(?:chandr[aā]s?h?t?a?ma|chandrashtama|tara|tārā|vedha|orbs?|aspects?|natal points?|midheaven|rising|kaksh?ya|kakṣyā)\b/iu,
  ],
  [
    'score or percentage',
    /[%％٪]|\b(?:scor(?:e[sd]?|ing)|percent(?:age)?s?|points?\s+(?:out of|total))\b|\p{N}+\s*(?:\/|of|out of)\s*\p{N}+|\p{N}+\s*(?:points?|stars?)\b/iu,
  ],
  [
    'colour rating',
    /[🟢🟡🔴🟠]|\b(?:red|amber|yellow|green)\s+(?:rating|flag|zone|light|level)|(?:rating|rated|status)\s*[:=-]?\s*(?:red|amber|yellow|green)\b/iu,
  ],
  [
    'remedy or gem',
    /\b(?:gem(?:stone)?s?|crystals?|rub(?:y|ies)|emeralds?|sapphires?|diamonds?|remed(?:y|ies)|yantras?|paid pujas?)\b/iu,
  ],
] as const;
const local: Record<Locale, ReadonlyArray<readonly [string, RegExp]>> = {
  en: [],
  kn: [
    ['legacy reading label', /ವಾಚನ/u],
    [
      'fear wording',
      /ಕೆಟ್ಟ|ಅಪಾಯ|ಭಯಾನಕ|ದುರದೃಷ್ಟ|ದುರ್ಬಲ|ಮಾರಕ|ವಿನಾಶ|ಪಾಪಗ್ರಹ|ಶಾಪ|ನೈಧನ/u,
    ],
    [
      'technical term',
      /ಚಂದ್ರಾಷ್ಟಮ|ತಾರಾಬಲ|ತಾರಾ(?:\s|$)|ವೇಧ|ಆರ್ಬ್|ದೃಷ್ಟಿಕೋನದ ಅಂತರ|ಗ್ರಹದೃಷ್ಟಿ|ಅಸ್ಪೆಕ್ಟ್|ಆಸ್ಪೆಕ್ಟ್|ಕಕ್ಷ್ಯ/u,
    ],
    ['score or percentage', /ಶೇಕಡ|ಪ್ರತಿಶತ|ಸ್ಕೋರ್|ಅಂಕಗಳು|\p{N}+\s*ಅಂಕ/u],
    ['colour rating', /(?:ಕೆಂಪು|ಹಸಿರು|ಹಳದಿ)\s*(?:ರೇಟಿಂಗ್|ಸಂಕೇತ|ಮಟ್ಟ|ವಲಯ)/u],
    ['remedy or gem', /ರತ್ನ|ಸ್ಫಟಿಕ|ಪರಿಹಾರ|ಯಂತ್ರಪೂಜೆ/u],
  ],
  hi: [
    // In educational prose पाठ can also mean a lesson.
    ['legacy reading label', /(?<!सीखा )पाठ(?:ों)?(?![\p{L}\p{M}]| की योजना)/u],
    [
      'fear wording',
      /बुरा|बुरी|बुरे|खतर|ख़तर|विनाश|अशुभ|दुर्भाग्य|कमज़ोर|कमजोर|मारक|शाप|श्राप|पापग्रह|नैधन/u,
    ],
    [
      'technical term',
      /चंद्राष्टम|चन्द्राष्टम|ताराबल|तारा(?:\s|$)|वेध|ऑर्ब|आस्पेक्ट|ग्रहदृष्टि|कक्ष्या|कक्ष्य/u,
    ],
    [
      'score or percentage',
      /प्रतिशत|फ़ीसदी|फीसदी|स्कोर|\p{N}+\s*(?:अंक|में से)/u,
    ],
    ['colour rating', /(?:लाल|हरी?|पीली?)\s*(?:रेटिंग|संकेत|श्रेणी|स्तर)/u],
    ['remedy or gem', /रत्न|क्रिस्टल|उपाय|पन्ना\s+(?:पहन|धारण)|नीलम/u],
  ],
};
const advice: Record<Locale, RegExp> = {
  en: /^(?:(?:today|this (?:month|week|year))[, :]*)?(?:try|take|write|put|choose|avoid|wear|buy|make|keep|ask|consider|start|focus|check|give|leave|plan|use|set|let|listen|remember|do|don't)\b|\byou (?:must|should|need to|have to)\b/iu,
  kn: /(?:ಮಾಡಿ|ಬರೆಯಿರಿ|ಇಡಿ|ಮಾಡಬೇಕು|ಬೇಕು|ನೋಡಿ|ಆರಿಸಿ|ಕೇಳಿ|ಇರಿಸಿ|ಬಿಡಿ|ಪ್ರಯತ್ನಿಸಿ|ತೆಗೆದುಕೊಳ್ಳಿ)(?=[\s.!?।]|$)/u,
  hi: /(?:करें|करो|चुनें|रखें|लिखें|लें|दें|सोचें|देखें|पहनें|चाहिए|ज़रूरी है)(?=[\s।.!?]|$)/u,
};
const modal: Record<Locale, RegExp> = {
  en: /\b(?:may|can)\b/iu,
  kn: /ಬಹುದು|ಬಹುದಾ|ಬಹುದೆ/u,
  hi: /सकत[ाीे]|सकें/u,
};
export function lintText(
  locale: Locale,
  value: unknown,
  toneLabel = false,
): string[] {
  if (typeof value !== 'string' || !value.trim())
    return ['missing ' + locale + ' copy'];
  const text = value.normalize('NFC');
  const hits = [...shared, ...local[locale]]
    .filter(([, pattern]) => pattern.test(text))
    .map(([reason]) => reason);
  if (/^(?:सहायक|ಬೆಂಬಲದಾಯಕ)$/u.test(text.trim()) ||
      (toneLabel && /सहायक|ಬೆಂಬಲದಾಯಕ/u.test(text))) hits.push('legacy tone label');
  if (/[{}]/u.test(text.replace(/\{(?:area|action|when|mover|target|date|day|day1|day2|start|end|planet|month|mainReading|nextReading|pairText|afterTime|child|childCount|count|counter|days|direction|gentleDays|grownChild|gulika|mantra|mantra2|movers|name|nextDay|others|quietNames|rahuEnd|range|reflection|ruler|satiPhase|star|steadyNames|sunrise|sunset|time|tithi|unknownLine|until|vishtiEnd|weekday|window|yama|yamaStart)\}/gu, '')))
    hits.push('unknown template slot');
  if (toneLabel && text === label('tone/Take care', locale)) return hits;
  for (const sentence of text.split(/[.!?।\n]+/u)) {
    if (advice[locale].test(sentence.trim()) && !modal[locale].test(sentence))
      hits.push('advice needs may/can');
  }
  return [...new Set(hits)];
}

type Copy = { key: string; locale: Locale; text: unknown };
function* translations(
  key: string,
  values: Record<string, unknown> | undefined,
): Generator<Copy> {
  for (const locale of locales) {
    const raw = values?.[locale];
    const text = key.startsWith('modules/home/copy.yaml#') && typeof raw === 'string' && raw.trim()
      ? homeWording(key.split('#')[1], locale, raw) : raw;
    yield { key, locale, text };
  }
}
export function* kbCopy(repo = root): Generator<Copy> {
  const readYaml = (name: string) =>
    parse(readFileSync(join(repo, 'kb', name), 'utf8'));
  for (const locale of locales) {
    const strings = JSON.parse(readFileSync(join(repo, 'packages/i18n/src', locale + '.json'), 'utf8'));
    yield { key: 'tone/app-supportive', locale, text: strings.supportive };
  }
  for (const tone of readYaml('shared/localization/reading.yaml').tones)
    yield* translations('tone/' + tone.en, tone);
  for (const name of ['asc', 'mc'])
    yield* translations('tooltip/' + name, readYaml('western/profile.yaml').point_tooltips[name]);
  for (const [name, area] of Object.entries(readYaml('life-areas/catalog.yaml').areas))
    yield* translations('area/' + name, area as Record<string, unknown>);
  for (const folder of [
    'modules/home',
    'western/transit-pairs',
    'western/transits',
    'vedic/transits',
    'numerology/pythagorean',
  ]) {
    for (const file of readdirSync(join(repo, 'kb', folder)).sort()) {
      if (
        !file.endsWith('.yaml') ||
        (folder === 'numerology/pythagorean' &&
          !/^personal-(?:day|month|year)(?:-|\.)/.test(file))
      )
        continue;
      const key = folder + '/' + file;
      const data = parse(readFileSync(join(repo, 'kb', key), 'utf8'));
      if (folder === 'modules/home') {
        for (const [name, copy] of Object.entries(data.messages ?? {}))
          yield* translations(
            key + '#' + name,
            copy as Record<string, unknown>,
          );
      } else if (data.visibility !== 'admin-only' && (data.id || data.user_text))
        yield* translations(data.id ?? key, data.user_text);
    }
  }
}
async function main() {
  let scanned = 0;
  const findings = new Map<string, number>();
  function check({ key, locale, text }: Copy, toneLabel = false) {
    scanned++;
    for (const reason of lintText(locale, text, toneLabel)) {
      const message = [key, locale, reason, JSON.stringify(text)].join(' | ');
      findings.set(message, (findings.get(message) ?? 0) + 1);
    }
  }
  for (const copy of kbCopy()) check(copy, copy.key.startsWith('tone/'));
  for (const mode of ['pack', 'sweep'] as const)
    for await (const view of views(mode)) {
      for (const { text, evidence, path } of view.lines)
        check(
          {
            key: 'composed/' + evidence.messageKey + '/' + path,
            locale: view.locale,
            text,
          },
          /(?:^|\.)tones?\b/.test(path),
        );
    }
  for (const [hit, count] of findings)
    console.error(hit + ' | occurrences ' + count);
  console.log(
    'Scanned ' +
      scanned +
      ' localized values. Distinct findings: ' +
      findings.size,
  );
  if (findings.size) process.exitCode = 1;
}
if (isEntry(import.meta.url))
  main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
