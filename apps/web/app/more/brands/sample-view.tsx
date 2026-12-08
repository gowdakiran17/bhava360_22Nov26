import type { Locale } from '@bhava360/i18n';
import { brandsCatalogue } from '../../../../../packages/i18n/src/brands';
import { activateCar, carActivationContext, carRuleChain } from '../../../../api/src/consumer/car-activation';
import { brandCatalogue, carBrand } from '../../../../api/src/consumer/brands-data';
import { getVedicEngine } from '../../../../api/src/consumer/runtime';
import type { CarRow } from '../../../../api/src/consumer/car-reading';
import { Brands } from './brands';
import { groups, type BrandsDisplay, type Screen } from './display';
import { mobiles, profile } from './sample';

export const sampleBirth = {
  latitude: 12.9716, longitude: 77.5946, birthInstantUtc: '1999-01-20T08:30:00Z',
  timeZone: profile.zone, timePrecision: 'known',
} as const;

export async function SampleBrands({ locale, screen, explicitLocale, base, sampleLink }: {
  locale: Locale;
  screen: Screen;
  explicitLocale?: boolean;
  base?: string;
  sampleLink?: boolean;
}) {
  const row = carBrand(screen === 'unknown-time' ? 'toyota' : screen);
  if (screen === 'cars' || row) {
    const facts = screen === 'unknown-time' ? null : (await getVedicEngine()).computeFacts(sampleBirth);
    const context = carActivationContext(facts);
    if (row) {
      const { reading } = activateCar(row, context, locale);
      return <Brands locale={locale} screen={screen} brandName={reading.name} explicitLocale={explicitLocale} base={base}
        data={null} sampleLink={sampleLink} carV3={{ person: profile.name, reading, sample: true, ruleChain: carRuleChain(row, facts) }} />;
    }
    const rows: CarRow[] = brandCatalogue.cars.map(({ row }) => {
      const { reading } = activateCar(row, context, locale);
      const { name, star, activation } = reading;
      return { name, star, slug: row[2]!, band: activation?.band ?? null, house: activation?.house ?? null, hit: activation?.hit ?? null };
    });
    return <Brands locale={locale} screen={screen} explicitLocale={explicitLocale} base={base} data={null}
      sampleLink={sampleLink} carV3={{ person: profile.name, rows, rising: context.natal?.chart.lagna, sample: true }} />;
  }
  const { text } = brandsCatalogue(locale);
  const data: BrandsDisplay = {
    person: { name: profile.name, profileLabel: text('brandsProfile'), birthStar: text('brandsBirthStar') },
    rows: screen === 'mobiles'
      ? groups.flatMap(group => mobiles[group].map(([name, sound, note]) => ({ row: [name, sound], group, note })))
      : [],
    intro: text('brandsLiveIntro'),
    aiLine: null,
    sample: true,
  };
  return <Brands locale={locale} screen={screen} explicitLocale={explicitLocale} base={base} data={data} />;
}
