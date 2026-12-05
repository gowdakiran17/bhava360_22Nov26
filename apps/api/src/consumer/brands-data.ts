import type { BrandsKey } from '../../../../packages/i18n/src/brands';

export const brandCategories = ['cars', 'mobiles', 'bikes', 'laptops', 'tvs', 'banks', 'clothing', 'fuel'] as const;
export type BrandCategory = (typeof brandCategories)[number];

export function isBrandCategory(value: string | null): value is BrandCategory {
  return brandCategories.some(category => category === value);
}
export type BrandDetail = 'toyota' | 'hyundai';
export type BrandGroup = 'good' | 'neutral' | 'skip';
export type BrandRow = readonly [name: string, sound: string, models?: string, detail?: BrandDetail];
export type BrandModel = readonly [name: string, sound: string, style: BrandsKey, sampleGroup?: BrandGroup];

type BrandEntry = { row: BrandRow };

export const brandCatalogue: Record<BrandCategory, readonly BrandEntry[]> = {
  cars: [
    { row: ['Tata Motors', 'Ta', 'Nexon, Punch, Harrier'] },
    { row: ['Kia', 'Ki', 'Seltos, Sonet, Carens'] },
    { row: ['Toyota', 'To', 'Glanza, Hyryder, Innova Hycross', 'toyota'] },
    { row: ['Skoda', 'Sko', 'Kushaq, Slavia, Kylaq'] },
    { row: ['Volkswagen', 'Vo'] },
    { row: ['Jeep', 'Jee'] },
    { row: ['Suzuki', 'Su'] },
    { row: ['Renault', 'Re'] },
    { row: ['Citroën', 'Si'] },
    { row: ['Maruti', 'Ma'] },
    { row: ['Hyundai', 'Hyun', 'Creta, Venue, Exter', 'hyundai'] },
    { row: ['Mahindra', 'Ma'] },
    { row: ['Honda', 'Ho'] },
    { row: ['MG', 'Em'] },
    { row: ['Nissan', 'Ni'] },
    { row: ['BYD', 'Bi'] },
    { row: ['BMW', 'Bi'] },
    { row: ['Mercedes-Benz', 'Mer'] },
    { row: ['Audi', 'Au'] },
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

export const brandModels: Record<BrandDetail | 'tata', readonly BrandModel[]> = {
  toyota: [
    ['Glanza', 'Ga', 'brandsHatchback'],
    ['Hyryder', 'Hai', 'brandsMidSize'],
    ['Innova Hycross', 'I', 'brandsMpv'],
    ['Fortuner', 'Pha', 'brandsFullSize'],
    ['Rumion', 'Ru', 'brandsCompactMpv'],
    ['Camry', 'Ca', 'brandsSedan'],
  ],
  hyundai: [
    ['Creta', 'Cre', 'brandsMidSize'],
    ['Venue', 'Ve', 'brandsCompactSuv'],
    ['Exter', 'Ex', 'brandsMicro'],
    ['Verna', 'Ve', 'brandsSedan'],
  ],
  tata: [
    ['Punch', 'Pu', 'brandsMicro'],
    ['Harrier', 'Ha', 'brandsMidSize'],
    ['Safari', 'Sa', 'brandsFullSize'],
  ],
};
