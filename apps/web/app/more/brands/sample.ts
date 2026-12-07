export const profile = {
  name: 'Asha',
  birthDate: '1999-01-20',
  birthTime: '14:00',
  zone: 'Asia/Kolkata',
  city: 'Bengaluru',
  birthStar: 'Shatabhisha',
  rising: 'Taurus',
  moon: 'Aquarius',
} as const;

export const groups = ['good', 'neutral', 'skip'] as const;
export type Tone = (typeof groups)[number];

export const cars = {
  good: [
    ['Tata Motors', 'Ta', 'Nexon, Punch, Harrier'],
    ['Kia', 'Ki', 'Seltos, Sonet, Carens'],
    ['Toyota', 'To', 'Glanza, Hyryder, Innova Hycross', 'toyota'],
    ['Skoda', 'Sko', 'Kushaq, Slavia, Kylaq'],
    ['Volkswagen', 'Vo'],
    ['Jeep', 'Jee'],
  ],
  neutral: [
    ['Suzuki', 'Su'], ['Renault', 'Re'], ['Citroën', 'Si'],
  ],
  skip: [
    ['Maruti', 'Ma'], ['Hyundai', 'Hyun', 'Creta, Venue, Exter', 'hyundai'],
    ['Mahindra', 'Ma'], ['Honda', 'Ho'], ['MG', 'Em'], ['Nissan', 'Ni'],
    ['BYD', 'Bi'], ['BMW', 'Bi'], ['Mercedes-Benz', 'Mer'], ['Audi', 'Au'],
  ],
} as const;

export const mobiles = {
  good: [
    ['OnePlus', 'Wan', 'brandsFriendly'], ['Vivo', 'Vi', 'brandsFriendly'],
    ['Oppo', 'O', 'brandsFriendly'], ['Xiaomi', 'Shao', 'brandsFriendly'],
    ['Motorola', 'Mo', 'brandsGettingThingsDone'], ['Google Pixel', 'Goo', 'brandsFriendliest'],
    ['Nothing', 'No', 'brandsWellBeing'], ['Nokia', 'No', 'brandsWellBeing'],
    ['Poco', 'Po', 'brandsFriendliest'],
  ],
  neutral: [
    ['Samsung', 'Sam', 'brandsSharedStar'], ['Realme', 'Ri', 'brandsSameFamily'],
    ['Redmi', 'Re', 'brandsSameFamily'],
  ],
  skip: [
    ['Apple', 'A', 'brandsNewStarts'], ['iQOO', 'I', 'brandsNewStarts'],
    ['Lava', 'La', 'brandsLessEasy'],
  ],
} as const;

export const models = {
  toyota: [
    ['Glanza', 'Ga', 'brandsHatchback', 'good'],
    ['Hyryder', 'Hai', 'brandsMidSize', 'good'],
    ['Innova Hycross', 'I', 'brandsMpv', 'skip'],
    ['Fortuner', 'Pha', 'brandsFullSize', 'good'],
    ['Rumion', 'Ru', 'brandsCompactMpv', 'neutral'],
    ['Camry', 'Ca', 'brandsSedan', 'good'],
  ],
  hyundai: [
    ['Creta', 'Cre', 'brandsMidSize', 'good'],
    ['Venue', 'Ve', 'brandsCompactSuv', 'good'],
    ['Exter', 'Ex', 'brandsMicro', 'skip'],
    ['Verna', 'Ve', 'brandsSedan', 'good'],
  ],
  tata: [
    ['Punch', 'Pu', 'brandsMicro', 'good'],
    ['Harrier', 'Ha', 'brandsMidSize', 'good'],
    ['Safari', 'Sa', 'brandsFullSize', 'neutral'],
  ],
} as const;

export const bestDay = {
  windows: ['6:33–7:30 AM', '12:14–1:11 PM', '3:05–4:02 PM'],
  avoid: '7:58–9:24 AM',
  alternatives: [
    ['brandsWednesday', '2:12–3:09 PM · 4:06–5:03 PM'],
    ['brandsFriday', '6:39–7:35 AM · 1:16–3:10 PM · 5:04–6:01 PM'],
  ],
} as const;

export const sampleChart = {
  lagna: 'Taurus',
  placements: [
    { planet: 'Sun', sign: 'Capricorn' }, { planet: 'Moon', sign: 'Aquarius' },
    { planet: 'Mars', sign: 'Libra' }, { planet: 'Mercury', sign: 'Sagittarius' },
    { planet: 'Jupiter', sign: 'Pisces' }, { planet: 'Venus', sign: 'Capricorn' },
    { planet: 'Saturn', sign: 'Aries' }, { planet: 'Rahu', sign: 'Cancer' },
    { planet: 'Ketu', sign: 'Capricorn' },
  ],
} as const satisfies import('../../../../api/src/consumer/car-reading').CarChart;

export const sampleActivation = {
  band: 'supportive', hit: 'cusp', chart: sampleChart, planets: [], venusHouse: 9,
  gate: 'comfortable', careHouses: [],
} as const;
