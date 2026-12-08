import type { Locale } from '@bhava360/i18n';
import { brandsCatalogue } from '../../../../../packages/i18n/src/brands';
import { Brands } from './brands';
import { groups, type BrandsDisplay, type Screen } from './display';
import { mobiles, profile, sampleActivation, sampleCarRows } from './sample';

import { brandCatalogue, carBrand } from '../../../../api/src/consumer/brands-data';
import { carNakshatraName, resolveCarNakshatra } from '../../../../api/src/consumer/brand-sounds';
import type { CarViewReading, CarViewRow } from './car-brands';

const sampleRows = (locale: Locale): CarViewRow[] => brandCatalogue.cars.map(({ row }) => {
  const [name, , slug] = row;
  const [band, house, hit] = sampleCarRows[slug as keyof typeof sampleCarRows];
  const origin = resolveCarNakshatra(row)!;
  return { name, slug: slug!, band, house, hit, star: carNakshatraName(origin.star, locale) };
});

export function SampleBrands({ locale, screen, explicitLocale, base }: {
  locale: Locale;
  screen: Screen;
  explicitLocale?: boolean;
  base?: string;
}) {
  if (screen === 'cars') {
    return <Brands locale={locale} screen={screen} explicitLocale={explicitLocale} base={base}
      data={null} carV2={{ person: profile.name, rows: sampleRows(locale), rising: profile.rising, sample: true }} />;
  }
  if (screen === 'toyota' || screen === 'maruti' || screen === 'hyundai' || screen === 'unknown-time') {
    const unknown = screen === 'unknown-time';
    const maruti = screen === 'maruti';
    const hyundai = screen === 'hyundai';
    const row = carBrand(hyundai ? 'hyundai' : maruti ? 'maruti' : 'toyota')!;
    const origin = resolveCarNakshatra(row)!;
    const reading: CarViewReading = {
      name: row[0], sound: row[1], star: carNakshatraName(origin.star, locale), pada: origin.pada,
      sign: hyundai ? 'Cancer' : maruti ? 'Leo' : 'Virgo', lord: hyundai ? 'Saturn' : maruti ? 'Ketu' : 'Sun',
      alias: hyundai ? 'Hu' : null,
      activation: unknown ? null : {
        ...sampleActivation, band: hyundai ? 'take_care' : 'supportive',
        house: hyundai ? 3 : maruti ? 4 : 5, lordHouses: hyundai ? [9, 10] : maruti ? [] : [4],
        care: hyundai ? [{ planet: 'Rahu', house: 3, why: 'enemy_sign' }] : [],
        gateDetail: { venus: { house: 9 }, fourthLord: { planet: 'Sun', house: 9 }, near: null },
      },
    };
    const ruleChain = [
      'Modern application (KRS brand-name method). Tara from the Moon, houses from the Moon and pada navamsa are not used.',
      `Brand table: ${reading.name} → ${reading.star} pada ${reading.pada}, ${reading.sign}. First sound ${reading.sound}.`,
      ...(unknown ? ['Star-only path. A birth time provides the rising degree needed to place the star in the chart.'] : [
        'Asha · 20 Jan 1999, 2:00 PM IST · Bengaluru · Lahiri.',
        `Equal cusps from the rising degree: house ${reading.activation!.house} falls in the same star.`,
        `No natal planets in ${reading.star}. ${reading.lord} is the star lord.`,
        'Venus in the 9th. Vehicle comfort: comfortable. Fit: Supportive.',
      ]),
    ];
    return <Brands locale={locale} screen={screen} brandName={reading.name} explicitLocale={explicitLocale} base={base}
      data={null} carV2={{ person: profile.name, reading, sample: true, ruleChain }} />;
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
