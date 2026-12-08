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
