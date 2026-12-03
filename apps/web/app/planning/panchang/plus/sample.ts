export const views = ['choghadiya', 'hora', 'travel', 'yogas'] as const;
export type View = (typeof views)[number];

export const summary = {
  choghadiya: ['plusChoghadiya', 'plusSummaryChoghadiya', 'plusNextChoghadiya', 'clock'],
  hora: ['plusHora', 'plusSummaryHora', 'plusNextHora', 'orbit'],
  travel: ['plusTravel', 'plusSummaryTravel', 'plusNextTravel', 'compass'],
  yogas: ['plusYogas', 'plusSummaryYogas', 'plusNextYogas', 'spark'],
} as const;

const rhythms = {
  Shubh: 'plusHarmonious', Rog: 'plusDifferent', Udveg: 'plusDifferent',
  Char: 'plusNeutral', Labh: 'plusHarmonious', Amrit: 'plusHarmonious', Kaal: 'plusDifferent',
} as const;

export const choghadiya = {
  day: [
    ['6:28 – 7:53 AM', 'Shubh'], ['7:53 – 9:18 AM', 'Rog'], ['9:18 – 10:44 AM', 'Udveg'],
    ['10:44 AM – 12:09 PM', 'Char'], ['12:09 – 1:34 PM', 'Labh'], ['1:34 – 2:59 PM', 'Amrit'],
    ['2:59 – 4:25 PM', 'Kaal'], ['4:25 – 5:50 PM', 'Shubh'],
  ],
  night: [
    ['5:50 – 7:25 PM', 'Amrit'], ['7:25 – 8:59 PM', 'Char'],
    ['8:59 – 10:34 PM', 'Rog'], ['10:34 PM – 12:09 AM', 'Kaal'],
  ],
} satisfies Record<string, readonly (readonly [string, keyof typeof rhythms])[]>;

export { rhythms };

export const hora = {
  day: [
    ['6:28 – 7:25 AM', 'Jupiter'], ['7:25 – 8:21 AM', 'Mars'], ['8:21 – 9:18 AM', 'Sun'],
    ['9:18 – 10:15 AM', 'Venus'], ['10:15 – 11:12 AM', 'Mercury'], ['11:12 AM – 12:09 PM', 'Moon'],
    ['12:09 – 1:06 PM', 'Saturn'], ['1:06 – 2:02 PM', 'Jupiter'], ['2:02 – 2:59 PM', 'Mars'],
    ['2:59 – 3:56 PM', 'Sun'], ['3:56 – 4:53 PM', 'Venus'], ['4:53 – 5:50 PM', 'Mercury'],
  ],
  night: [
    ['5:50 – 6:53 PM', 'Moon'], ['6:53 – 7:56 PM', 'Saturn'], ['7:56 – 8:59 PM', 'Jupiter'],
    ['8:59 – 10:03 PM', 'Mars'], ['10:03 – 11:06 PM', 'Sun'], ['11:06 PM – 12:09 AM', 'Venus'],
  ],
} as const;

export const week = [
  ['Thu', 'S'], ['Fri', 'W'], ['Sat', 'E'], ['Sun', 'W'], ['Mon', 'E'], ['Tue', 'N'], ['Wed', 'N'],
] as const;

export const directions = ['N', 'W', 'E', 'S'] as const;

export const december = [
  [5, 'Sat', '11:49 AM', '6:29 AM'], [7, 'Mon', '3:48 PM', '6:30 AM'],
  [14, 'Mon', '6:34 – 9:12 AM'], [18, 'Fri', '4:10 PM', '6:36 AM'],
  [18, 'Fri', '4:10 PM', '6:36 AM', true], [20, 'Sun', '6:37 AM – 2:56 PM'],
  [22, 'Tue', '6:38 – 10:45 AM'], [23, 'Wed', '6:38 AM', '4:53 AM'],
  [24, 'Thu', '1:47 AM', '6:39 AM'], [25, 'Fri', '6:39 AM – 10:50 PM'],
  [30, 'Wed', '3:37 PM', '6:42 AM'],
] as const;
