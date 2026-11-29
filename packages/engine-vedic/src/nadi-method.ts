import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

const prefix = 'nadi.nakshatra-nadi.';
const notes = [
  ['power-planets'],
  ['power-planets'],
  ['power-planets'],
  ['power-planets'],
  ['line-weight', 'three-line-chain-per-planet'],
  ['line-weight'],
  ['line-weight'],
  ['not-covered'],
  ['period-roles'],
] as const;
function load(name: string) {
  return parse(
    readFileSync(
      new URL(
        '../../../kb/nadi/nakshatra-nadi/' + name + '.yaml',
        import.meta.url,
      ),
      'utf8',
    ),
  );
}
export const nadiModule = {
  featureFlag: 'engine.nadi',
  enabledByDefault: false,
  visibility: 'admin-only',
} as const;
export const convention = Object.freeze({
  profile: 'kp-chalita',
  ayanamsa: 'krishnamurti',
  siderealMode: 5,
  node: 'true',
  yearDays: 365.25,
  houses: 'bhava-chalita-sripati',
  lordship: 'sign',
} as const);
export const provenance = { convention, verification: 'unverified' } as const;

export function loadNadiMethod() {
  const module = load('module');
  if (
    module.enabled !== false ||
    module.visibility !== nadiModule.visibility ||
    module.approval !== 'draft'
  )
    throw new Error('Unexpected Nadi review state');
  const files = new Set<string>([
    'zodiac-stars-and-quarters',
    'sub-division',
    'planet-house-combination',
    'node-combination',
    'planet-aspects',
  ]);
  const locators = notes.map((names, i) => {
    const id = 'CN-A0' + (i + 1);
    const note = module.class_method_index[id];
    if (
      !note ||
      note.rule_ids.length !== names.length ||
      !names.every((n) => note.rule_ids.includes(prefix + n))
    )
      throw new Error('Unexpected Nadi rule binding: ' + id);
    names.forEach((name) => files.add(name));
    return {
      id,
      ruleIds: names.map((name) => prefix + name),
      locator: String(note.locator),
    };
  });
  for (const name of files) {
    const r = load(name);
    if (
      r.id !== prefix + name ||
      r.approval !== 'draft' ||
      r.visibility !== 'admin-only' ||
      r.status !== 'held'
    )
      throw new Error('Unexpected Nadi rule state: ' + name);
  }
  return {
    locators,
    weights: module.internal_line_weights as {
      sl: number;
      nl: number;
      pl: number;
    },
    copy: module.preview_copy as Record<
      'quiet' | 'withheld',
      Record<'en' | 'kn' | 'hi', string>
    >,
  };
}
