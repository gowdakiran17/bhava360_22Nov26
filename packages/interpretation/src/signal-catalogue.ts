// Load the committed admin resources outside the adapters. Public copy is resolved downstream.
import { readFileSync } from 'node:fs';
function bundle(name: string) {
  return JSON.parse(
    readFileSync(
      new URL('../../../kb/dist-json/admin/' + name + '.json', import.meta.url),
      'utf8',
    ),
  );
}
const western = bundle('western'),
  vedic = bundle('vedic');
interface Rule {
  rule: { life_areas: string[]; evidence: { direction: string } };
}
export const rules: Record<string, Rule> = { ...western.rules, ...vedic.rules };
export const aspectFamilies: Record<string, string[]> =
  western.resources['western/personal-horoscopes/compose.yaml'].groups;
export const matrix: Record<string, Record<string, string>> = bundle('catalog')
  .resources['shared/confidence/output-matrix.yaml'].rows;
export const numberAreas: Record<string, { life_areas: string[] }> =
  bundle('numerology').resources['numerology/areas.yaml']?.values ?? {};

export const planetAreas: Record<string, string[]> =
  western.resources['western/areas.yaml'].planet_fallback;
