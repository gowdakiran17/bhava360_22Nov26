import type { Locale } from '@bhava360/i18n';
import { brandsCatalogue } from '../../../../../packages/i18n/src/brands';
import { Brands } from './brands';
import { groups, type BrandsDisplay, type Screen } from './display';
import { bestDay, cars, mobiles, models, profile, sampleActivation } from './sample';

import { brandCatalogue, carBrand } from '../../../../api/src/consumer/brands-data';
import { carNakshatraName, resolveCarNakshatra } from '../../../../api/src/consumer/brand-sounds';
import type { CarReading, CarRow } from '../../../../api/src/consumer/car-reading';

const supportive = ['toyota', 'maruti', 'mahindra', 'audi', 'suzuki'];
const sampleOrder = [...supportive, 'hyundai', 'jeep', 'kia'];
const sampleRows: CarRow[] = [...brandCatalogue.cars].sort((a, b) => {
  const rank = (slug: string | undefined) => {
    const index = sampleOrder.indexOf(slug ?? '');
    return index < 0 ? sampleOrder.length : index;
  };
  return rank(a.row[3]) - rank(b.row[3]);
}).map(({ row: [name, , , slug] }) => ({
  name, slug: slug!, band: supportive.includes(slug!) ? 'supportive' : slug === 'honda' ? 'take_care' : 'steady',
}));

export function SampleBrands({ locale, screen, explicitLocale, base }: {
  locale: Locale;
  screen: Screen;
  explicitLocale?: boolean;
  base?: string;
}) {
  if (screen === 'cars') {
    return <Brands locale={locale} screen={screen} explicitLocale={explicitLocale} base={base}
      data={null} carV2={{ person: profile.name, rows: sampleRows }} />;
  }
  if (screen === 'toyota' || screen === 'maruti' || screen === 'unknown-time') {
    const unknown = screen === 'unknown-time';
    const maruti = screen === 'maruti';
    const row = carBrand(maruti ? 'maruti' : 'toyota')!;
    const origin = resolveCarNakshatra(row)!;
    const reading: CarReading = {
      name: row[0], sound: row[1], star: carNakshatraName(origin.star, locale), pada: origin.pada,
      sign: maruti ? 'Leo' : 'Virgo', lord: maruti ? 'Ketu' : 'Sun',
      activation: unknown ? null : { ...sampleActivation, house: maruti ? 4 : 5, lordHouses: maruti ? [] : [4] },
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
      : groups.flatMap(group => cars[group].map(row => ({ row, group }))),
    models,
    intro: text('brandsLiveIntro'),
    aiLine: null,
    sampleDay: bestDay,
  };
  return <Brands locale={locale} screen={screen} explicitLocale={explicitLocale} base={base} data={data} />;
}
