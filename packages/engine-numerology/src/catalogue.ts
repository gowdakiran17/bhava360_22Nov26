import { readFileSync } from 'node:fs';

export type Alphabet = 'pythagorean' | 'chaldean';
type Table = Record<string, string>;
export interface Script {
  consonants: Table;
  vowels: Table;
  marks: Table;
  signs: Table;
  nukta: string;
  nukta_consonants: Table;
  virama: string;
}
interface Calculation {
  mapping: Table;
  preserve_at_each_reduction: number[];
  fields: string[];
  metrics: Table;
}
interface Pythagorean extends Calculation {
  life_path_methods: { default: 'components' };
  debt_detection: { compounds: number[]; eligible_stages: string[] };
}
function load() {
  const data = JSON.parse(
    readFileSync(
      new URL('../../../kb/dist-json/admin/numerology.json', import.meta.url),
      'utf8',
    ),
  );
  const resource = <T>(id: string): T => {
    const row = data.resources['numerology/' + id + '.yaml'];
    if (!row) throw new Error('Missing numerology resource ' + id);
    return row;
  };
  return {
    profiles: resource<{
      system_selection: { India: Alphabet; other_default: Alphabet };
    }>('profiles'),
    pythagorean: resource<Pythagorean>('pythagorean/calculation'),
    chaldean: resource<Calculation>('chaldean/calculation'),
    compounds: resource<{
      source_equivalents: Record<number, number>;
      original_editorial_themes: Table;
    }>('chaldean/compounds'),
    ank: resource<{ mapping: Table }>('ank-jyotish/calculation'),
    grid: resource<{ layout: number[][]; default_fill: string }>('lo-shu/grid'),
    kua: resource<{ input_policy: { allowed_calculation_inputs: string[] } }>(
      'kua/profile',
    ),
    transliteration: resource<{
      scheme: string;
      scripts: Record<'hi' | 'kn', Script>;
    }>('transliteration'),
    rules: data.rules as Record<string, { public_key: string }>,
  };
}
let cached: ReturnType<typeof load> | undefined;
export const catalogue = () => (cached ??= load());
