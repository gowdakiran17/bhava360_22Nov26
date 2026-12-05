import { createHash } from 'node:crypto';
import type { PhrasingPort } from '@bhava360/ai';
import { hasHomeTechnicalCopy, phrase } from '@bhava360/interpretation';
import type { Locale } from '@bhava360/i18n';

// A port is configured for exactly one provider/model. Rotating the port also
// isolates its cache. Only accepted public paragraphs enter this bounded cache.
const caches = new WeakMap<PhrasingPort, Map<string, string>>();
export function homePhrasing(
  port: PhrasingPort | undefined,
  profileId: string,
  localDate: string,
  period: string,
  locale: Locale,
  copy: 'general' | 'plain-home' = 'general',
) {
  let calls = 0;
  return async (
    slot: string,
    lines: string[],
    context: NonNullable<Parameters<typeof phrase>[3]>,
  ) => {
    if (!port || !lines.length) return { text: lines.join(' '), aiLine: null };
    const hash = createHash('sha256')
      .update(JSON.stringify([lines, context]))
      .digest('hex');
    const key = JSON.stringify([
      profileId,
      localDate,
      period,
      slot,
      locale,
      copy,
      hash,
    ]);
    let cache = caches.get(port);
    if (!cache) {
      cache = new Map();
      caches.set(port, cache);
    }
    const hit = cache.get(key);
    if (hit) return { text: hit, aiLine: hit };
    if (calls >= 4) return { text: lines.join(' '), aiLine: null };
    calls++;
    const result = await phrase(lines, locale, port, context);
    if (copy === 'plain-home' && hasHomeTechnicalCopy(result.text, locale))
      return { text: lines.join(' '), aiLine: null };
    if (result.aiLine) {
      if (cache.size >= 1024) cache.delete(cache.keys().next().value!);
      cache.set(key, result.aiLine);
    }
    return result;
  };
}
