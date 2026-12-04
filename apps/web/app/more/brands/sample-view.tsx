import type { Locale } from '@bhava360/i18n';
import { brandsCatalogue } from '../../../../../packages/i18n/src/brands';
import { Brands } from './brands';
import { groups, type BrandsDisplay, type Screen } from './display';
import { bestDay, cars, mobiles, models, profile } from './sample';

export function SampleBrands({ locale, screen, explicitLocale, base }: {
  locale: Locale;
  screen: Screen;
  explicitLocale?: boolean;
  base?: string;
}) {
  const { text } = brandsCatalogue(locale);
  const data: BrandsDisplay = {
    person: { name: profile.name, profileLabel: text('brandsProfile'), birthStar: text('brandsBirthStar') },
    rows: screen === 'mobiles'
      ? groups.flatMap(group => mobiles[group].map(([name, sound, note]) => ({ row: [name, sound], group, note })))
      : groups.flatMap(group => cars[group].map(row => ({ row, group }))),
    models,
    intro: text('brandsIntro'),
    aiLine: text('brandsIntro'),
    sampleDay: bestDay,
  };
  return <Brands locale={locale} screen={screen} explicitLocale={explicitLocale} base={base} data={data} />;
}
