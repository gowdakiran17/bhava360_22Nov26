import type { ComponentProps } from 'react';
import type { catalogue } from '@bhava360/i18n';
import type { GlyphIcon } from '@bhava360/ui';

export const areas = {
  work: 'Work',
  money: 'Money',
  love: 'Love',
  health: 'Health',
  family: 'Family',
  study: 'Study',
} as const;

export type Area = keyof typeof areas;
type Copy = Extract<keyof ReturnType<typeof catalogue>, `areas${string}`>;
type Glyph = ComponentProps<typeof GlyphIcon>['name'];
type Row = readonly [Glyph, Copy, Copy];
type DateRow = readonly [number, Copy, Copy, Copy];

type Reading = {
  shapes: readonly Row[];
  transit: Row;
  dates: readonly DateRow[];
};

// Frozen December 2026 reading for the synthetic Asha fixture.
export const readings = {
  work: {
    shapes: [
      ['moon', 'areasWorkMoon', 'areasWorkMoonCopy'],
      ['orbit', 'areasWorkSaturn', 'areasWorkSaturnCopy'],
      ['work', 'areasWorkMars', 'areasWorkMarsCopy'],
    ],
    transit: ['orbit', 'areasWorkTransit', 'areasWorkTransitCopy'],
    dates: [
      [2, 'areasWed', 'areasMercuryEvent', 'areasMercuryEventCopy'],
      [14, 'areasMon', 'areasStartWork', 'areasMercuryHora'],
      [16, 'areasWed', 'areasSunEvent', 'areasSunEventCopy'],
      [23, 'areasWed', 'areasStartWork', 'areasWorkHora'],
    ],
  },
  money: {
    shapes: [
      ['money', 'areasMoneyJupiter', 'areasMoneyJupiterCopy'],
      ['coin', 'areasMoneyMercury', 'areasMoneyMercuryCopy'],
    ],
    transit: ['orbit', 'areasMoneyTransit', 'areasMoneyTransitCopy'],
    dates: [
      [14, 'areasMon', 'areasPlannedBuy', 'areasMoneyHora'],
      [24, 'areasThu', 'areasMoonEvent', 'areasMoonEventCopy'],
      [25, 'areasFri', 'areasPlannedBuy', 'areasVenusHora'],
    ],
  },
} as const satisfies Record<'work' | 'money', Reading>;

export const sharedPeriod: Row = ['clock', 'areasPeriod', 'areasPeriodCopy'];
