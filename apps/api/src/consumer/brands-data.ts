import type { BrandsKey } from '../../../../packages/i18n/src/brands';

export type BrandCategory = 'cars' | 'mobiles';
export type BrandDetail = 'toyota' | 'hyundai';
export type BrandGroup = 'good' | 'neutral' | 'skip';
export type BrandRow = readonly [name: string, sound: string, models?: string, detail?: BrandDetail];
export type BrandModel = readonly [name: string, sound: string, style: BrandsKey, sampleGroup?: BrandGroup];

type BrandEntry = { row: BrandRow; star?: string };

// The S08 sample supplies the display names and sounds. A frozen group alone
// cannot identify a star. Entries without a documented assignment stay ungrouped.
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
    // S08's brandsSharedStar explicitly identifies this as Asha's frozen birth star.
    { row: ['Samsung', 'Sam'], star: 'vedic.nakshatras.shatabhisha' },
    { row: ['Realme', 'Ri'] },
    { row: ['Redmi', 'Re'] },
    { row: ['Apple', 'A'] },
    { row: ['iQOO', 'I'] },
    { row: ['Lava', 'La'] },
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
