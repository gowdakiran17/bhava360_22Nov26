import { readFileSync } from 'node:fs';
import { localScheduleTime } from '@bhava360/core';
import type { computeMuhurta } from './muhurta';
function bundle(path: string) {
  return JSON.parse(
    readFileSync(
      new URL('../../../kb/dist-json/' + path + '.json', import.meta.url),
      'utf8',
    ),
  );
}
export function projectMuhurta(
  result: ReturnType<typeof computeMuhurta>,
  approved: ReadonlySet<string>,
  locale: 'en' | 'kn' | 'hi',
) {
  if (!['en', 'kn', 'hi'].includes(locale) || !result.admin.ranked.length)
    return [];
  const rules = bundle('admin/vedic').rules;
  const readings = bundle('public/vedic').readings;
  const english = bundle('public/locales/en').messages as Record<
    string,
    string
  >;
  const messages =
    locale === 'en' ? english : bundle('public/locales/' + locale).messages;
  const labels = new Map(
    Object.entries(english)
      .filter(([, v]) => ['Supportive', 'Steady', 'Take care'].includes(v))
      .map(([k, v]) => [v, messages[k] as string]),
  );
  return result.admin.ranked.flatMap((w) => {
    if (!w.tone || w.convention.useAbhijit) return [];
    const id = 'vedic.muhurta.window-' + w.tone.toLowerCase().replace(' ', '-');
    if (!approved.has(id) || !approved.has(w.convention.activityProfile))
      return [];
    const user_text = messages[readings[rules[id]?.public_key]?.user_text];
    const localized_tone = labels.get(w.tone);
    return typeof user_text === 'string' && localized_tone
      ? [
          {
            localized_tone,
            user_text,
            startLocal: localScheduleTime(w.startUtc, w.timeZone),
            endLocal: localScheduleTime(w.endUtc, w.timeZone),
          },
        ]
      : [];
  });
}
