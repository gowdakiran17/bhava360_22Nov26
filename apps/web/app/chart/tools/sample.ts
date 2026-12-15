import { chartToolsCatalogue, type Locale } from '@bhava360/i18n';
import type { ToolData } from '../../../../api/src/consumer/chart-tool-types';

export function chartToolSample(locale: Locale): ToolData {
  const t = chartToolsCatalogue(locale);
  return {
    reading: [
      { planet: 'jupiter', sign: 12, house: 11, line: t.readingJupiter },
      { planet: 'moon', sign: 11, house: 10, line: t.readingMoon },
      { planet: 'venus', sign: 10, house: 9, line: t.readingVenus },
      { planet: 'saturn', sign: 1, house: 12, line: t.readingSaturn },
    ],
    yogas: [{ kind: 'durudhara' }, { kind: 'jupiterOwn', house: 11 }],
    doshas: [
      { kind: 'mangal', present: false },
      { kind: 'kaal', present: false },
      { kind: 'sunKetu', present: true, house: 9 },
    ],
    strength: [
      { planet: 'jupiter', band: 'supported', dignity: 'own' },
      { planet: 'venus', band: 'steady', dignity: 'friend' },
      { planet: 'moon', band: 'steady' },
      { planet: 'saturn', band: 'lighter', dignity: 'weak' },
    ],
    ashtakavarga: [{ house: 11, band: 'supported' }, { house: 10, band: 'steady' }, { house: 12, band: 'lighter' }],
  };
}
