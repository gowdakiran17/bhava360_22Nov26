import { kbJson } from '@bhava360/core/kb-json';

type VedicExport = {
  resources: {
    'vedic/padas/namakshar.yaml': { syllables: Record<string, string[]>; display_syllables: Record<string, { kn: string; hi: string }> };
  };
};
export function namingSounds() {
  return kbJson<VedicExport>('admin/vedic').resources['vedic/padas/namakshar.yaml'].syllables;
}

export function namingSoundLabels(locale: string): Record<string, string> {
  if (locale !== 'kn' && locale !== 'hi') return {};
  const { display_syllables } = kbJson<VedicExport>('admin/vedic').resources['vedic/padas/namakshar.yaml'];
  return Object.fromEntries(Object.entries(display_syllables).map(([token, labels]) => [token, labels[locale]]));
}
