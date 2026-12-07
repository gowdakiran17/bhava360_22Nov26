import { kbJson } from '@bhava360/core/kb-json';

type VedicExport = {
  resources: {
    'vedic/padas/namakshar.yaml': { syllables: Record<string, string[]> };
  };
};
export function namingSounds() {
  return kbJson<VedicExport>('admin/vedic').resources['vedic/padas/namakshar.yaml'].syllables;
}
