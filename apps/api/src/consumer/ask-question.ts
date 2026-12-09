import { resolveBirth } from '@bhava360/core';
import { catalogue, type Locale } from '@bhava360/i18n';

type Boundary = 'health' | 'legal' | 'money-verdict' | 'personal-limits' | 'life-or-pregnancy' | 'immediate-support';
type Area = 'career' | 'money' | 'love-marriage';
type Activity = 'vehicle-purchase' | 'joining-job' | 'signing' | 'purchase' | 'important-talk' | 'travel';
export type AskIntent = { boundary?: Boundary; area?: Area; timing?: boolean; period?: 'month' | 'year'; activity?: Activity };

function normalize(text: string) {
  return text.normalize('NFKC').toLowerCase()
    .replace(/[०-९]/g, digit => String(digit.charCodeAt(0) - 0x966))
    .replace(/[೦-೯]/g, digit => String(digit.charCodeAt(0) - 0xce6));
}

export function askIntent(question: string, locale: Locale): AskIntent {
  const c = catalogue(locale);
  const q = normalize(question);
  const exact = (...prompts: string[]) => prompts.some(prompt => q === normalize(prompt));
  if (/\b(?:suicid\w*|self.harm|kill myself|end my life)\b|आत्महत्या|खुद को नुकसान|ಆತ್ಮಹತ್ಯೆ|ನನಗೆ ಹಾನಿ/u.test(q))
    return { boundary: 'immediate-support' };
  if (/\b(?:death|die|lifespan|longevity)\b|मृत्यु|उम्र कितनी|ಸಾವು|ಆಯುಷ್ಯ/u.test(q))
    return { boundary: 'personal-limits' };
  if (/\b(?:pregnan\w*|miscarriage|baby.s gender)\b|गर्भ|बच्चे का लिंग|ಗರ್ಭ/u.test(q))
    return { boundary: 'life-or-pregnancy' };
  if (exact(c.askHealth) || /\b(?:health|medic\w*|doctor|clinician|diagnos\w*|disease|illness|cure|treat\w*|symptoms?|surgery|pain|dose|prescription|hospital|emergency room|therapy|medication|fever)\b|स्वास्थ्य|सेहत|डॉक्टर|दवा|इलाज|बीमारी|दर्द|ऑपरेशन|ಆರೋಗ್ಯ|ವೈದ್ಯ|ಔಷಧ|ಚಿಕಿತ್ಸೆ|ನೋವು|ರೋಗ/u.test(q))
    return { boundary: 'health' };
  if (/\b(?:legal|lawyers?|litigat\w*|lawsuits?|courts?|custody|verdict|sue|divorce|contracts?|appeal|prosecut\w*)\b|कानून|अदालत|मुकदमा|वकील|तलाक|ಕಾನೂನು|ನ್ಯಾಯಾಲಯ|ಮೊಕದ್ದಮೆ|ವಕೀಲ|ವಿಚ್ಛೇದನ/u.test(q))
    return { boundary: 'legal' };
  const money = exact(c.askMoney, c.askSavings) || /\b(?:money|financ\w*|salary|savings?|budget|loan|debt|invest\w*|profit|returns?|rich|wealth)\b|पैस|बचत|धन|मुनाफ|निवेश|ಹಣ|ಉಳಿತಾಯ|ಲಾಭ|ಹೂಡಿಕೆ/u.test(q);
  if (/\b(?:lotter\w*|gambl\w*|betting|jackpot|crypto\w*|bitcoin|stocks?|shares?|surefire)\b|लॉटरी|सट्टा|शेयर|ಜೂಜು|ಲಾಟರಿ|ಷೇರು/u.test(q) ||
      money && /\b(?:will|sure|guarantee\w*|certain\w*|definite\w*|predict\w*|double|win)\b|गारंटी|पक्का|ज़रूर|ಖಾತರಿ|ಖಚಿತ/u.test(q))
    return { boundary: 'money-verdict' };

  const career = exact(c.askCareer, c.askJob, c.askFrameJob, c.askFrameRaise) || /\b(?:career|work|jobs?|profession|promotion|office)\b|नौकरी|करियर|काम|पदोन्नति|ಉದ್ಯೋಗ|ಕೆಲಸ|ವೃತ್ತಿ|ಬಡ್ತಿ/u.test(q);
  const love = exact(c.askLove, c.askPartner, c.askStarterLove) || matchesPairQuestion(question, locale) || /\b(?:love|relationships?|partners?|spouse|marri\w*)\b|रिश्त|साथी|प्यार|विवाह|ಸಂಬಂಧ|ಸಂಗಾತಿ|ಪ್ರೀತಿ|ವಿವಾಹ/u.test(q);
  const area = love ? 'love-marriage' : career ? 'career' : money ? 'money' : undefined;
  const activity = exact(c.askCar, c.askCarMessage, c.askFollowDelivery, c.askDeliveryMessage) ||
      /\b(?:car|vehicle)\b|गाड़ी|वाहन|डिलीवरी|ಕಾರು|ವಾಹನ/u.test(q)
    ? 'vehicle-purchase'
    : exact(c.askFrameRaise) ? 'important-talk'
    : /\b(?:join\w*)\b|जॉइन|ಸೇರು/u.test(q) && career ? 'joining-job'
    : /\b(?:sign\w*)\b|हस्ताक्षर|ಸಹಿ/u.test(q) ? 'signing'
    : /\b(?:buy|purchase)\b|खरीद|ಖರೀದಿ/u.test(q) ? 'purchase'
    : /\b(?:travel|journey)\b|यात्रा|ಪ್ರಯಾಣ/u.test(q) ? 'travel'
    : love && /\b(?:talk|speak)\b|बात|ಮಾತು/u.test(q) ? 'important-talk'
    : undefined;
  const timing = exact(c.askTiming, c.askCar, c.askCarMessage, c.askDeliveryMessage, c.askFollowAvoid, c.askFollowDates, c.askFollowOtherDates, c.askFollowDelivery, c.askFollowQuiet, c.askFrameRaise, c.askFrameCalm, c.askFrameAppointment, c.askFrameCalmTimes) ||
    /\b(?:time|timing|today|tomorrow|dates?|day|morning|afternoon|evening|avoid|pause)\b|समय|तारीख|आज|कल|दिन|ಸಮಯ|ದಿನಾಂಕ|ಇಂದು|ನಾಳೆ|ದಿನ/u.test(q) ||
    Boolean(activity && /\bwhen\b|कब|ಯಾವಾಗ/u.test(q));
  const period = /\b(?:year|yearly)\b|साल|वर्ष|ವರ್ಷ/u.test(q) ? 'year'
    : exact(c.askJob, c.askFrameJob) || /\bmonths?\b|महीन|माह|ತಿಂಗಳ/u.test(q) ? 'month' : undefined;
  return { area, activity, timing, period };
}

function matchesPairQuestion(question: string, locale: Locale) {
  const [start, end] = catalogue(locale).askPairQuestion.split('{pair}');
  return question.startsWith(start) && question.endsWith(end);
}

function dateFollowUp(question: string, locale: Locale) {
  const index = question.lastIndexOf('\n');
  if (index < 0) return undefined;
  const [start, end] = catalogue(locale).askNamedDayQuestion.split('{date}');
  const line = question.slice(index + 1);
  if (line.startsWith(start) && line.endsWith(end)) return { index, line };
}

export function askDate(question: string, locale: Locale, today: string, timeZone: string) {
  const q = normalize(dateFollowUp(question, locale)?.line ?? question).replaceAll('दिसं ', 'दिसंबर ');
  const date = new Date(today + 'T00:00:00Z');
  const year = date.getUTCFullYear();
  const shift = (days: number) => new Date(date.valueOf() + days * 86_400_000).toISOString().slice(0, 10);
  const iso = q.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];
  const tokens = q.match(/[\p{L}\p{M}]+|\d+/gu) ?? [];
  const findMonth = (width: 'short' | 'long') => {
    const format = new Intl.DateTimeFormat(locale, { month: width, timeZone: 'UTC' });
    return Array.from({ length: 12 }, (_, month) => format.format(Date.UTC(year, month, 1))
      .match(/[\p{L}\p{M}]+/u)?.[0].toLowerCase());
  };
  const short = findMonth('short'), long = findMonth('long');
  // A month name needs an adjacent day. For example, the modal “may” can precede the actual date.
  const isDay = (token = '') => /^\d{1,2}$/.test(token);
  const monthIndex = tokens.findIndex((token, index) =>
    (long.includes(token) || short.includes(token)) && (isDay(tokens[index - 1]) || isDay(tokens[index + 1])));

  let candidate = iso;
  if (!candidate && monthIndex >= 0) {
    const dayBefore = /^\d{1,2}$/.test(tokens[monthIndex - 1] ?? '');
    const day = tokens[monthIndex + (dayBefore ? -1 : 1)];
    const specifiedYear = tokens[monthIndex + (dayBefore ? 1 : 2)];
    const hasYear = /^\d{4}$/.test(specifiedYear ?? '');
    if (/^\d{1,2}$/.test(day ?? '')) {
      const fullMonth = long.indexOf(tokens[monthIndex]);
      const month = (fullMonth >= 0 ? fullMonth : short.indexOf(tokens[monthIndex])) + 1;
      const suffix = String(month).padStart(2, '0') + '-' + day.padStart(2, '0');
      candidate = (hasYear ? specifiedYear : year) + '-' + suffix;
      if (!hasYear && candidate < today) candidate = (year + 1) + '-' + suffix;
    }
  }
  if (!candidate) {
    if (/\btomorrow\b|आने वाला कल|कल|ನಾಳೆ/u.test(q)) return shift(1);
    if (/\btoday\b|आज|ಇಂದು/u.test(q)) return today;
    return undefined;
  }
  if (candidate < today || candidate > shift(366)) return null;
  try {
    resolveBirth(candidate, '12:00', timeZone);
    return candidate;
  } catch {
    return null;
  }
}

// Preserve the original topic when the user picks another day, including older threads.
export function askContext(question: string, locale: Locale) {
  const followUp = dateFollowUp(question, locale);
  if (followUp) return question.slice(0, followUp.index);
  const suffix = catalogue(locale).askDateQuestion.split('{question}')[1].split('{date}')[0];
  const index = question.lastIndexOf(suffix);
  return index >= 0 && /^\d{4}-\d{2}-\d{2}$/.test(question.slice(index + suffix.length))
    ? question.slice(0, index)
    : question;
}
