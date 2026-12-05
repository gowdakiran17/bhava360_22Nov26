export const views = ['choghadiya', 'hora', 'travel', 'yogas'] as const;
export type View = (typeof views)[number];

export const summary = {
  choghadiya: ['plusChoghadiya', 'panLiveChoghadiyaSummary', 'clock'],
  hora: ['plusHora', 'panLiveHoraSummary', 'orbit'],
  travel: ['plusTravel', 'panLiveTravelSummary', 'compass'],
  yogas: ['plusYogas', 'panLiveYogasSummary', 'orbit'],
} as const;

export const rhythms = {
  shubh: 'panLiveSupportive', rog: 'panLiveTakeCare', udveg: 'panLiveTakeCare',
  char: 'panLiveSteady', labh: 'panLiveSupportive', amrit: 'panLiveSupportive', kaal: 'panLiveTakeCare',
} as const;
