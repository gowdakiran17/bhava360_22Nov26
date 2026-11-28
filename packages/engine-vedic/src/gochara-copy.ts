import { readFileSync } from 'node:fs';
import type { computeGochara } from './gochara';

function bundle(path: string) {
  return JSON.parse(
    readFileSync(
      new URL('../../../kb/dist-json/' + path + '.json', import.meta.url),
      'utf8',
    ),
  );
}

// Produce text only from approved default Moon-relative readings for this snapshot.
export function projectGochara(
  facts: ReturnType<typeof computeGochara>,
  approved: ReadonlySet<string>,
  locale: 'en' | 'kn' | 'hi',
): { text: string }[] {
  const { convention, rows } = facts.admin;
  if (
    !['en', 'kn', 'hi'].includes(locale) ||
    convention.saturnProfile !== 'sign-ingress-v1' ||
    convention.vedhaVariant !== 'forward' ||
    convention.bavProfile !== 'bphs-seven-graha-337'
  )
    return [];
  const rules = bundle('admin/vedic').rules;
  const readings = bundle('public/vedic').readings;
  const messages = bundle('public/locales/' + locale).messages;
  const text = new Set<string>();
  for (const row of rows) {
    if (row.moonHouse === null || row.body === 'ketu') continue;
    const id = 'vedic.transits.' + row.body + '-moon-house-' + row.moonHouse;
    if (!approved.has(id)) continue;
    const key = readings[rules[id]?.public_key]?.user_text;
    if (typeof messages[key] === 'string') text.add(messages[key]);
  }
  return [...text].map((text) => ({ text }));
}
