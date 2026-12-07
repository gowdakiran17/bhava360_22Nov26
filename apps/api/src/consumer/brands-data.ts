import { carBrandNakshatras } from './car-brand-nakshatra';
import type { BrandsKey } from '../../../../packages/i18n/src/brands';

import type { BrandCategory } from './brand-categories';
export { brandCategories, isBrandCategory, type BrandCategory } from './brand-categories';

export type BrandDetail = string;
export type BrandGroup = 'good' | 'neutral' | 'skip';
export type BrandRow = readonly [name: string, sound: string, models?: string, detail?: BrandDetail];
export type BrandModel = readonly [name: string, sound: string, style: BrandsKey, sampleGroup?: BrandGroup];

type BrandEntry = { row: BrandRow };
const carModelNames: Partial<Record<keyof typeof carBrandNakshatras, string>> = {
  'tata-motors': 'Nexon, Punch, Harrier',
  'kia': 'Seltos, Sonet, Carens',
  'toyota': 'Glanza, Hyryder, Innova Hycross',
  'skoda': 'Kushaq, Slavia, Kylaq',
  'hyundai': 'Creta, Venue, Exter',
};

export const brandCatalogue: Record<BrandCategory, readonly BrandEntry[]> = {
  cars: [
    ...(Object.keys(carBrandNakshatras) as (keyof typeof carBrandNakshatras)[]).map(slug => {
      const { name, sound } = carBrandNakshatras[slug];
      return { row: [name, sound, carModelNames[slug], slug] as const };
    }),
    { row: ['MG', 'Em', undefined, 'mg'] },
    { row: ['BYD', 'Bi', undefined, 'byd'] },
  ],
  mobiles: [
    { row: ['OnePlus', 'Wan'] },
    { row: ['Vivo', 'Vi'] },
    { row: ['Oppo', 'O'] },
    { row: ['Xiaomi', 'Shao'] },
    { row: ['Motorola', 'Mo'] },
    { row: ['Google Pixel', 'Goo'] },
    { row: ['Nothing', 'No'] },
    { row: ['Nokia', 'No'] },
    { row: ['Poco', 'Po'] },
    { row: ['Samsung', 'Sam'] },
    { row: ['Realme', 'Ri'] },
    { row: ['Redmi', 'Re'] },
    { row: ['Apple', 'A'] },
    { row: ['iQOO', 'I'] },
    { row: ['Lava', 'La'] },
  ],
  bikes: [
    { row: ['Hero MotoCorp', 'He'] }, { row: ['Bajaj Auto', 'Ba'] },
    { row: ['TVS Motor', 'Ti'] }, { row: ['Royal Enfield', 'Ro'] },
    { row: ['Honda', 'Ho'] }, { row: ['Suzuki', 'Su'] }, { row: ['Yamaha', 'Ya'] },
  ],
  laptops: [
    { row: ['Acer', 'E'] }, { row: ['Asus', 'E'] }, { row: ['Apple', 'A'] },
    { row: ['Dell', 'De'] }, { row: ['HP', 'E'] }, { row: ['Lenovo', 'Le'] },
  ],
  tvs: [
    { row: ['Godrej', 'Go'] }, { row: ['Havells', 'Ha'] }, { row: ['Voltas', 'Vo'] },
    { row: ['Blue Star', 'Blu'] }, { row: ['Crompton', 'Kro'] },
    { row: ['Bajaj Electricals', 'Ba'] }, { row: ['Samsung', 'Sam'] },
    { row: ['Sony', 'So'] }, { row: ['LG', 'El'] },
  ],
  banks: [
    { row: ['State Bank of India', 'Ste'] }, { row: ['HDFC Bank', 'E'] },
    { row: ['ICICI Bank', 'Ai'] }, { row: ['Axis Bank', 'A'] },
    { row: ['Kotak Mahindra Bank', 'Ko'] }, { row: ['Canara Bank', 'Ka'] },
  ],
  clothing: [
    { row: ['Bata India', 'Ba'] }, { row: ['Fabindia', 'Fa'] }, { row: ['Raymond', 'Re'] },
    { row: ['Arvind', 'Ar'] }, { row: ['Page Industries', 'Pe'] },
    { row: ['Siyaram’s', 'Si'] }, { row: ['Puma', 'Pu'] },
  ],
  fuel: [
    { row: ['IndianOil', 'In'] }, { row: ['Bharat Petroleum', 'Bha'] },
    { row: ['Hindustan Petroleum', 'Hi'] }, { row: ['Shell', 'She'] },
    { row: ['Nayara Energy', 'Na'] }, { row: ['Jio-bp', 'Ji'] },
  ],
};

export function carBrand(slug: string) {
  return brandCatalogue.cars.find(({ row }) => row[3] === slug)?.row;
}

export const brandModels: Readonly<Partial<Record<string, readonly BrandModel[]>>> = {
  toyota: [
    ['Glanza', 'Ga', 'brandsHatchback'],
    ['Hyryder', 'Hai', 'brandsMidSize'],
    ['Innova Hycross', 'I', 'brandsMpv'],
    ['Fortuner', 'Pha', 'brandsFullSize'],
    ['Rumion', 'Ru', 'brandsCompactMpv'],
    ['Camry', 'Ca', 'brandsSedan'],
  ],
  kia: [
    ['Seltos', 'Se', 'brandsMidSize'],
    ['Sonet', 'So', 'brandsCompactSuv'],
    ['Carens', 'Ca', 'brandsMpv'],
  ],
  skoda: [
    ['Kushaq', 'Ku', 'brandsMidSize'],
    ['Slavia', 'Sla', 'brandsSedan'],
    ['Kylaq', 'Ky', 'brandsCompactSuv'],
  ],
  hyundai: [
    ['Creta', 'Cre', 'brandsMidSize'],
    ['Venue', 'Ve', 'brandsCompactSuv'],
    ['Exter', 'Ex', 'brandsMicro'],
    ['Verna', 'Ve', 'brandsSedan'],
  ],
  'tata-motors': [
    ['Nexon', 'Ne', 'brandsCompactSuv'],
    ['Punch', 'Pu', 'brandsMicro'],
    ['Harrier', 'Ha', 'brandsMidSize'],
    ['Safari', 'Sa', 'brandsFullSize'],
  ],
};
