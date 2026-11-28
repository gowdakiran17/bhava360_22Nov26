import { readFileSync } from 'node:fs';
export type Scheme = 'seven' | 'eight';
export function loadJaimini() {
  const bundle = JSON.parse(
    readFileSync(
      new URL('../../../kb/dist-json/admin/jaimini.json', import.meta.url),
      'utf8',
    ),
  );
  const tables = bundle.resources;
  const karakas = tables['jaimini/chara-karakas/methods.yaml'] as {
    classical_candidates: string[];
    eight_addition: string;
    default_scheme: Scheme;
    schemes: Record<Scheme, string[]>;
    sign_width_arcsec: number;
  };
  const padas = tables['jaimini/arudha-padas/methods.yaml'] as {
    rulers: string[];
    dual_lord_profile: string;
    calculation: {
      exception_when_raw_distance: number[];
      advance_from_raw: number;
    };
  };
  const dual = tables[padas.dual_lord_profile] as {
    profile: string;
    pairs: Record<string, [string, string]>;
  };
  const targets: number[][] =
    tables['jaimini/rashi-drishti/signs.yaml'].targets;
  const argala = tables['jaimini/argala/pairs.yaml'] as {
    special_malefics: string[];
    primary: Record<string, number>;
    secondary: Record<string, number>;
  };
  const sthira: Record<string, string> =
    tables['jaimini/raja-yogas/synthesis.yaml'].sthira_karakas;
  return { karakas, padas, dual, targets, argala, sthira };
}
export type JaiminiCatalogue = ReturnType<typeof loadJaimini>;

// Only the default stable reference is eligible for consumer copy in this slice.
// Approval is supplied by the caller's KB overlay; the bundle alone is insufficient.
export function projectJaiminiReference(
  facts: ReturnType<typeof import('./jaimini').computeJaimini>,
  approved: ReadonlySet<string>,
  locale: 'en' | 'kn' | 'hi',
): { text: string } | null {
  const { convention, karakamsha } = facts.admin;
  const id = 'jaimini.karakamsa.atmakaraka';
  if (
    !karakamsha ||
    convention.karakaScheme !== 'seven' ||
    convention.karakamshaMode !== 'karakamsa' ||
    convention.arudhaVariant !== 'exception-tenth' ||
    !approved.has(id) ||
    !['en', 'kn', 'hi'].includes(locale)
  )
    return null;
  function bundle(path: string) {
    return JSON.parse(
      readFileSync(
        new URL('../../../kb/dist-json/' + path + '.json', import.meta.url),
        'utf8',
      ),
    );
  }
  const publicKey = bundle('admin/jaimini').rules[id].public_key;
  const key = bundle('public/jaimini').readings[publicKey]?.user_text;
  const text = bundle('public/locales/' + locale).messages[key];
  return typeof text === 'string' ? { text } : null;
}
