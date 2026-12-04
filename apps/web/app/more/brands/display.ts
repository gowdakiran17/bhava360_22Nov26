import type { BrandsDTO } from '../../../../api/src/consumer/brands';
import type { BrandDetail, BrandGroup, BrandModel, BrandRow } from '../../../../api/src/consumer/brands-data';
import type { Locale } from '@bhava360/i18n';
import { brandsCatalogue, type BrandsKey } from '../../../../../packages/i18n/src/brands';

export const groups = ['good', 'neutral', 'skip'] as const satisfies readonly BrandGroup[];
export type Tone = BrandGroup;
export type Screen = 'hub' | 'cars' | 'mobiles' | BrandDetail;
export type Brand = BrandRow;
export type Model = BrandModel;
export type RowData = { row: Brand; group: Tone | null; note?: BrandsKey };
export type BrandsDisplay = {
  person: { name: string; profileLabel: string; birthStar: string; localBirth?: string };
  rows: readonly RowData[];
  models: Record<BrandDetail | 'tata', readonly Model[]> | null;
  intro: string | null;
  aiLine: string | null;
  chart?: string;
  sampleDay?: {
    windows: readonly string[];
    avoid: string;
    alternatives: readonly (readonly [BrandsKey, string])[];
  };
};

export function liveDisplay(data: BrandsDTO, locale: Locale): BrandsDisplay | null {
  if (!data.feed) return null;
  const { feed } = data;
  const { text, common } = brandsCatalogue(locale);
  const at = new Date(feed.birthInstantUtc);
  const localBirth = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium', timeZone: data.timeZone,
    ...(feed.timePrecision === 'unknown' ? {} : { timeStyle: 'short' }),
  }).format(at);
  return {
    person: {
      name: data.name,
      profileLabel: text('brandsLiveProfile').replace('{name}', () => data.name),
      birthStar: text('brandsLiveBirthStar').replace('{star}', feed.birthStar),
      localBirth: localBirth + ' · ' + data.city,
    },
    rows: feed.rows,
    models: feed.models,
    intro: feed.intro,
    aiLine: feed.aiLine,
    chart: text('brandsLiveChart').replace('{rising}', feed.rising ?? common.comingSoon)
      .replace('{moon}', feed.moon ?? common.comingSoon),
  };
}
