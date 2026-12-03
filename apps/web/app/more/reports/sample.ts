import { catalogue } from '@bhava360/i18n';
import type { GlyphName } from '@bhava360/ui';

const area = {
  career: {
    title: 'reportsCareer',
    teaser: 'reportsCareerTeaser',
    copy: 'reportsCareerCopy',
    art: 'work',
    minutes: 6,
  },
  relationships: {
    title: 'reportsRelationships',
    teaser: 'reportsRelationshipsTeaser',
    copy: 'reportsRelationshipsCopy',
    art: 'love',
    minutes: 6,
  },
  money: {
    title: 'reportsMoney',
    teaser: 'reportsMoneyTeaser',
    copy: 'reportsMoneyCopy',
    art: 'money',
    minutes: 5,
  },
  health: {
    title: 'reportsHealth',
    teaser: 'reportsHealthTeaser',
    copy: 'reportsHealthCopy',
    art: 'health',
    minutes: 4,
  },
} as const;

export const hubAreas = [
  area.career,
  area.relationships,
  area.money,
  area.health,
];
export const yearAreas = [
  area.career,
  area.money,
  area.relationships,
  area.health,
];

type Strings = ReturnType<typeof catalogue>;
export type ReportProps = { c: Strings; comingSoon: (title: string) => void };

export const shifts = [
  {
    icon: 'orbit',
    tone: 'inner',
    title: 'reportsShift1',
    date: 'reportsShiftDate1',
    copy: 'reportsShiftCopy1',
  },
  {
    icon: 'globe',
    tone: 'family',
    title: 'reportsShift2',
    date: 'reportsShiftDate2',
    copy: 'reportsShiftCopy2',
  },
  {
    icon: 'globe',
    tone: 'health',
    title: 'reportsShift3',
    date: 'reportsShiftDate3',
    copy: 'reportsShiftCopy3',
  },
] as const satisfies ReadonlyArray<{
  icon: GlyphName;
  tone: string;
  title: keyof Strings;
  date: keyof Strings;
  copy: keyof Strings;
}>;

export const keyMonths = [1, 2, 3, 4, 5, 6] as const;
