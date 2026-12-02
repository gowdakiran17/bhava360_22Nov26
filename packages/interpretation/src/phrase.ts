import type { PhrasingPort } from '@bhava360/ai';
import type { Locale } from './period-copy';
import { homeSentences } from './home-content';

const modal = {
  en: /\b(may|can|could|might)\b/i,
  kn: /ಬಹುದು|ಬಹುದಾ|ಬಹುದೆ|ಬಹುದಿ|ಇರಬಹುದು/,
  hi: /सक|संभव|शायद/,
};
const language = {
  en: /[a-z]/i,
  kn: /\p{Script=Kannada}/u,
  hi: /\p{Script=Devanagari}/u,
};
const banned =
  /[%₹$]|\b(?:score|points?|doom|curse|guarantee\w*|danger|gem\w*|paid|must|will|lucky)\b|भय|गारंटी|रत्न|अनिवार्य|ಭಯ|ರತ್ನ|ಖಚಿತವಾಗಿ/iu;
// Accept sentence reordering and equivalent soft modals. All other words and
// punctuation within a sentence must survive, preserving names, negation and dates.
function signature(s: string, locale: Locale) {
  return s
    .normalize('NFC')
    .trim()
    .replace(/\s+/gu, ' ')
    .replace(locale === 'en' ? /\b(may|can|could|might)\b/gi : /$^/, '~');
}
export async function phrase(
  lines: readonly string[],
  locale: Locale,
  port?: PhrasingPort,
  context?: { firstName: string; areaLabels: string[] },
) {
  const text = lines.join(' '),
    fallback = { text, aiLine: null as string | null };
  if (!port || !text) return fallback;
  try {
    const result = await port.phrase(
      JSON.stringify({
        sentences: lines,
        firstName:
          context && /^\p{L}[\p{L}\p{M}'’–-]*$/u.test(context.firstName)
            ? context.firstName
            : undefined,
        areaLabels: context?.areaLabels,
      }),
      locale,
    );
    const out = homeSentences(result.text, locale);
    if (
      result.attribution !== '✦ AI' ||
      !out.length ||
      out.some(
        (s) =>
          !modal[locale].test(s) || !language[locale].test(s) || banned.test(s),
      )
    )
      return fallback;
    const keys = (rows: readonly string[]) =>
      rows.map((s) => signature(s, locale)).sort();
    if (
      JSON.stringify(keys(out)) !==
      JSON.stringify(keys(homeSentences(text, locale)))
    )
      return fallback;
    return { text: result.text, aiLine: result.text };
  } catch {
    return fallback;
  }
}
