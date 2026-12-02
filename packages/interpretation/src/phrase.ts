import type { PhrasingPort } from '@bhava360/ai';
import type { Locale } from './period-copy';
import { validPhrasing } from './phrasing-validation';
import type { SystemTone } from './signals';

export async function phrase(
  lines: readonly string[],
  locale: Locale,
  port?: PhrasingPort,
  context?: {
    firstName?: string;
    areaLabels: string[];
    tone?: SystemTone | null;
  },
) {
  const text = lines.join(' '),
    fallback = { text, aiLine: null as string | null };
  if (!port || !text) return fallback;
  try {
    const firstName =
      context?.firstName && /^\p{L}[\p{L}\p{M}'’–-]*$/u.test(context.firstName)
        ? context.firstName
        : undefined;
    const result = await port.phrase(
      JSON.stringify({
        sentences: lines,
        firstName,
        tone: context?.tone,
        areaLabels: context?.areaLabels,
      }),
      locale,
    );
    const candidate = result.text.trim();
    if (
      result.attribution !== '✦ AI' ||
      !validPhrasing(candidate, text, locale, [
        firstName ?? '',
        ...(context?.areaLabels ?? []),
      ])
    )
      return fallback;
    return { text: candidate, aiLine: candidate };
  } catch {
    return fallback;
  }
}
