import type { VedicFacts } from '@bhava360/engine-vedic';

export type Planet = keyof VedicFacts['grahas'];
export type Band = 'supported' | 'steady' | 'lighter';

export type ToolData = {
  reading: { planet: Planet; sign: number; house: number | null; line: string | null }[];
  yogas: ({ kind: 'durudhara' } | { kind: 'jupiterOwn'; house: number | null })[];
  doshas: { kind: 'mangal' | 'kaal' | 'sunKetu'; present: boolean | null; house?: number | null }[];
  strength: { planet: Planet; band: Band | null; dignity?: 'own' | 'friend' | 'weak' }[];
  ashtakavarga: { house: number; band: Band }[];
};
export type ToolView = keyof ToolData;

export type ChartToolDTO<K extends ToolView = ToolView> = {
  profileId: string;
  feed: { rows: ToolData[K]; missingBirthTime: boolean } | null;
};
