import { glossaryTerm, label, message, type Locale } from './period-copy';
import { homeSentences } from './home-content';

const scripts = {
  en: /\p{Script=Latin}/u,
  kn: /\p{Script=Kannada}/u,
  hi: /\p{Script=Devanagari}/u,
};
const modal = {
  en: /\b(may|can|could|might)\b/i,
  kn: /ಬಹುದು|ಬಹುದಾ|ಬಹುದೆ|ಬಹುದಿ/,
  hi: /सक|संभव|शायद/,
};
const banned =
  /[%％₹$✦<>]|\b(?:percent(?:age)?s?|scores?|points?|doom|death|fatal|bad luck|bloodstone|pujas?|yantras?|ratna|longevity|curs(?:e|ed)|danger\w*|fear\w*|guarantee\w*|gems?\w*|crystals?|ruby|emerald|sapphire|diamond|paid|remed(?:y|ies)|rituals?|mantras?|puja|must|will|lucky|dignity|exalt(?:ed|ation)|debilitat\w*|confidence|rule\s*id|(?:vedic|western|numerology)\.)\b|प्रतिशत|अंक|गारंटी|रत्न|अनिवार्य|उपाय|निश्चित रूप|भय|खतरा|श्राप|ಶೇಕಡಾ|ಅಂಕ|ಪರಿಹಾರ|ಭಯ|ರತ್ನ|ಖಚಿತವಾಗಿ|ಅಪಾಯ/iu;
const technicalId = /\b[a-z][a-z0-9_-]*(?:\.[a-z][a-z0-9_-]*){2,}\b/iu;
const houses =
  /(?:\bhouse\s*(?:number\s*)?|भाव\s*|ಭಾವ\s*)#?\s*(?:\p{Nd}+|(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b)|(?:\p{Nd}+(?:st|nd|rd|th|वां|वें|ನೇ)?|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|प्रथम|दूसर[ेा]|तीसर[ेा]|पहले|ಮೊದಲ|ಎರಡನೇ)\s*(?:house\b|भाव|ಭಾವ)/iu;
const indicHouse =
  /(?:पहले|पहला|प्रथम|दूसर[ेा]|तीसर[ेा]|चौथ[ेा]|पाँचव[ेा]ं?|छठ[ेा]|सातव[ेा]ं?|आठव[ेा]ं?|नौव[ेा]ं?|दसव[ेा]ं?|ग्यारहव[ेा]ं?|बारहव[ेा]ं?|[०-९0-9]+\s*(?:वाँ|वां|वें)?)\s*(?:घर|भाव)|(?:ಮೊದಲ|ಎರಡನೇ|ಮೂರನೇ|ನಾಲ್ಕನೇ|ಐದನೇ|ಆರನೇ|ಏಳನೇ|ಎಂಟನೇ|ಒಂಬತ್ತನೇ|ಹತ್ತನೇ|ಹನ್ನೊಂದನೇ|ಹನ್ನೆರಡನೇ|[೦-೯0-9]+\s*(?:ನೇ)?)\s*(?:ಮನೆ|ಭಾವ)/u;
const planetAliases: Record<string, string> = {
  sun: 'surya sūrya ravi aditya',
  moon: 'chandra soma',
  mars: 'mangal mangala kuja angaraka',
  mercury: 'budh budha',
  jupiter: 'guru brihaspati brhaspati',
  venus: 'shukra sukra',
  saturn: 'shani sani',
  rahu: 'rāhu',
  ketu: 'kethu',
  uranus: '',
  neptune: '',
  pluto: '',
};
const areaAliases: Record<string, string> = {
  career: 'work career job employment promotion salary dismissal',
  money:
    'money wealth finances finance income savings expenses financial debt loan lottery jackpot windfall',
  'love-marriage':
    'love marriage relationship relationships spouse partner romance romantic',
  'family-home': 'family home household pregnancy divorce',
  learning: 'learning education study studies',
  health: 'health wellness diagnosis treatment surgery illness',
  business: 'business',
  'travel-relocation': 'travel abroad relocation',
  'friends-gains': 'friends gains',
  children: 'children child',
  'property-vehicles': 'property vehicles',
  spirituality: 'spirituality spiritual',
};
function vocabulary(locale: Locale) {
  const words = new Set<string>();
  function add(value?: string) {
    if (value) words.add(value.toLocaleLowerCase(locale));
  }
  for (const [body, aliases] of Object.entries(planetAliases)) {
    [body, ...aliases.split(' '), glossaryTerm(body, locale)].forEach(add);
    for (const form of ['nominative', 'genitive'])
      add(
        label(
          'modules/home/composer.yaml#planet-forms/' + body + '/' + form,
          locale,
        ),
      );
  }
  for (const [key, aliases] of Object.entries(areaAliases)) {
    aliases.split(' ').forEach(add);
    add(message('modules/home/copy.yaml#messages/area-noun-' + key, locale));
    label('life-areas/catalog.yaml#' + key, locale)
      ?.split(/\s+(?:&|और|ಮತ್ತು)\s+/u)
      .forEach(add);
  }
  for (const tone of ['Supportive', 'Steady', 'Take care'])
    add(label('tone/' + tone, locale));
  for (const word of 'सूर्य रवि चन्द्र चंद्र सोम कुज बृहस्पति शुक्र शनि अरुण वरुण यम राहु केतु पैसे नौकरी विवाह सेहत धन बुध मंगल गुरु संतान व्यवसाय शिक्षा यात्रा सोमवार मंगलवार बुधवार गुरुवार शुक्रवार शनिवार रविवार ಸೂರ್ಯ ರವಿ ಸೋಮ ಕುಜ ಶುಕ್ರ ಶನಿ ರಾಹು ಕೇತು ಗುರು ಬುಧ ಮಂಗಳ ವಿವಾಹ ಉದ್ಯೋಗ ಆಸ್ತಿ ಹಣ ಪ್ರೀತಿ ಆರೋಗ್ಯ ಕುಟುಂಬ'.split(
    ' ',
  ))
    add(word);
  for (const width of ['long', 'short'] as const) {
    const month = new Intl.DateTimeFormat(locale, {
      month: width,
      timeZone: 'UTC',
    });
    const weekday = new Intl.DateTimeFormat(locale, {
      weekday: width,
      timeZone: 'UTC',
    });
    for (let i = 0; i < 12; i++)
      add(month.format(Date.UTC(2026, i, 1)).replace(/\.$/, ''));
    for (let i = 1; i <= 7; i++)
      add(weekday.format(Date.UTC(2026, 0, i)).replace(/\.$/, ''));
  }
  // The English modal "may" is handled separately from the calendar month.
  if (locale === 'en') words.delete('may');
  const terms = [...words]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const boundary = locale === 'en' ? '(?![\\p{L}\\p{M}])' : '';
  return new RegExp(
    '(?<![\\p{L}\\p{M}])(?:' + terms.join('|') + ')' + boundary,
    'giu',
  );
}
const terms = {
  en: vocabulary('en'),
  kn: vocabulary('kn'),
  hi: vocabulary('hi'),
};
const numbers =
  /\p{Nd}+(?:[-/:.,]\p{Nd}+)*(?:st|nd|rd|th)?|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|today|tomorrow|yesterday|tonight)\b/giu;
const dates =
  /(?:[\p{L}\p{M}]+[.]?\s+\p{Nd}+(?:st|nd|rd|th)?|\p{Nd}+(?:st|nd|rd|th)?\s+[\p{L}\p{M}]+)/gu;
export function validPhrasing(
  text: string,
  source: string,
  locale: Locale,
  supplied: readonly string[],
) {
  if (
    text.length < source.length / 2 ||
    text.length > source.length * 1.6 ||
    banned.test(text) ||
    technicalId.test(text) ||
    houses.test(text) ||
    indicHouse.test(text)
  )
    return false;
  const output = homeSentences(text, locale);
  if (!output.length || output.length > homeSentences(source, locale).length)
    return false;
  for (const sentence of output) {
    if (
      !modal[locale].test(sentence) ||
      !scripts[locale].test(sentence) ||
      [...sentence].some((c) => /\p{L}/u.test(c) && !scripts[locale].test(c))
    )
      return false;
  }
  // A soft modal does not make reversing a caution a faithful rewrite.
  const negative = {
    en: /\b(?:not|never|cannot)\b|n['’]t\b/iu,
    kn: /ಬೇಡ|ಬಾರದು|ಸಾಧ್ಯವಿಲ್ಲ/u,
    hi: /नहीं|कभी न|मत\s/u,
  };
  if (negative[locale].test(source) !== negative[locale].test(text))
    return false;
  const allowed = [source, ...supplied].join(' ').normalize('NFC');
  for (const pattern of [
    terms[locale],
    numbers,
    dates,
    ...(locale === 'en'
      ? [
          /\bMay\b/g,
          /\b(?:next|last|this)\s+(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|week|month|year)\b/gi,
        ]
      : []),
  ]) {
    const tokens = (s: string) =>
      Array.from(s.matchAll(pattern), (m) => m[0].toLocaleLowerCase(locale));
    const present = new Set(tokens(allowed));
    if (tokens(text.normalize('NFC')).some((entity) => !present.has(entity)))
      return false;
  }
  return true;
}
