import { localizedDateTime } from '../../../lib/time-range';
import type { VehicleComfort } from '../../../../api/src/consumer/car-d16';
import type { BrandsDTO } from '../../../../api/src/consumer/brands';
import type { BrandCategory, BrandDetail, BrandGroup, BrandRow } from '../../../../api/src/consumer/brands-data';
import type { CarReading, CarRow, CarSign } from '../../../../api/src/consumer/car-reading';
import { optionalDate } from '../../../lib/optional-date';
import type { Locale } from '@bhava360/i18n';
import { brandsCatalogue, type BrandsKey } from '../../../../../packages/i18n/src/brands';

export const groups = ['good', 'neutral', 'skip'] as const satisfies readonly BrandGroup[];
export type Tone = BrandGroup;
export type Screen = 'hub' | BrandCategory | BrandDetail;
export type Brand = BrandRow;
export type RowData = { row: Brand; group: Tone | null; note?: BrandsKey };
type MobileFeed = Extract<NonNullable<BrandsDTO['feed']>, { mobile?: unknown }>;
export type MobileRow = NonNullable<MobileFeed['mobile']>[number];

export type BrandsDisplay = {
  mobile?: MobileFeed['mobile'];
  mobileDetail?: MobileFeed['mobileDetail'];
  person: { name: string; profileLabel: string; birthStar: string; city?: string; localBirth?: string };
  rows: readonly RowData[];
  carV3?: { comfort?: VehicleComfort | null; person: string; rising?: CarSign | null; rows?: readonly CarRow[]; reading?: CarReading };
  intro: string | null;
  aiLine: string | null;
  counts?: NonNullable<BrandsDTO['feed']>['counts'];
  needsBirthTime?: boolean;
  timeUnknown?: boolean;
  sample?: boolean;
};

export function liveDisplay(data: BrandsDTO, locale: Locale): BrandsDisplay | null {
  if (!data.feed) return null;
  const { feed } = data;
  const cars = feed.rows.flatMap(entry => 'hit' in entry ? [entry] : []);
  const { text } = brandsCatalogue(locale);
  const at = optionalDate(feed.birthInstantUtc);
  const localBirth = at && localizedDateTime(locale, {
    dateStyle: 'medium', timeZone: data.timeZone,
    ...(feed.timePrecision === 'unknown' ? {} : { timeStyle: 'short' }),
  })(at);
  return {
    person: {
      name: data.name,
      profileLabel: text('brandsLiveProfile').replace('{name}', () => data.name),
      birthStar: feed.birthStar ? text('brandsLiveBirthStar').replace('{star}', feed.birthStar) : '',
      city: data.city,
      localBirth,
    },
    ...('mobile' in feed ? { mobile: feed.mobile, mobileDetail: feed.mobileDetail } : {}),
    rows: feed.rows.map(({ row, group }) => ({
      row,
      group: group === 'good' || group === 'neutral' || group === 'skip' ? group : null,
    })),
    carV3: data.category === 'cars' ? {
      person: data.name,
      comfort: 'comfort' in feed ? feed.comfort : null,
      ...(feed.detail ? { reading: feed.detail } : {
        rising: feed.rising as CarSign | null,
        rows: cars.flatMap(({ row: [name, , slug], group, placement, star, hit, house, related }) => slug ? [{
          name, slug, placement, star, hit, house, related, band: group === 'supportive' || group === 'steady' || group === 'take_care' ? group : null,
        }] : []),
      }),
    } : undefined,
    intro: feed.intro,
    aiLine: feed.aiLine,
    counts: feed.counts,
    timeUnknown: feed.timePrecision === 'unknown',
    needsBirthTime: feed.timePrecision === 'unknown' && !feed.birthStar,
  };
}
