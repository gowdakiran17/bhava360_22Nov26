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
