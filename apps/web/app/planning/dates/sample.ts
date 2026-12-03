import type { catalogue } from '@bhava360/i18n';

export type Copy = ReturnType<typeof catalogue>;
type DateKey = Extract<keyof Copy, `dates${string}`>;

export const profiles = {
  asha: {
    label: 'datesAsha',
    birthDate: '1999-01-20',
    birthTime: '14:00',
    zone: 'Asia/Kolkata',
    place: 'Bengaluru',
    rising: 'Taurus',
    moon: 'Aquarius',
    star: 'Shatabhisha',
  },
  ravi: { label: 'datesRavi', relation: 'partner', star: 'Purva Ashadha' },
  kabir: { label: 'datesKabir', ageMonths: 7, star: 'Rohini' },
} as const;

export const events = [
  ['Wedding', 'rings', 'wedding'],
  ['Griha', 'home2', 'home', '/range'],
  ['Shop', 'shop', 'opening'],
  ['Signing', 'pen', 'travel'],
  ['GoldBuying', 'coin', 'purchase'],
  ['Vehicle', 'car', 'food'],
  ['Child', 'baby', 'wedding', '/child'],
  ['Travel', 'globe', 'travel'],
] as const;

export type DateRow = {
  day: number;
  weekday: 'datesFri' | 'datesWed' | 'datesThu' | 'datesMon';
  name: DateKey;
  time: string;
  windows: number;
  details?: true;
  withRavi?: true;
};

export const results: { month: DateKey; monthISO: string; rows: DateRow[] }[] = [
  { month: 'datesJanuary', monthISO: '2027-01', rows: [
    { day: 15, weekday: 'datesFri', name: 'datesRevatiSaptami', time: '6:46 – 7:43 AM', windows: 1 },
    { day: 20, weekday: 'datesWed', name: 'datesMrigashiraTrayodashi', time: '9:39 – 10:36 AM', windows: 2, details: true },
    { day: 28, weekday: 'datesThu', name: 'datesChitraSaptami', time: '12:09 – 12:55 PM', windows: 1 },
  ] },
  { month: 'datesFebruary', monthISO: '2027-02', rows: [
    { day: 11, weekday: 'datesThu', name: 'datesRevatiPanchami', time: '12:10 – 12:57 PM', windows: 3 },
  ] },
  { month: 'datesMarch', monthISO: '2027-03', rows: [
    { day: 5, weekday: 'datesFri', name: 'datesShravanaDwadashi', time: '5:28 – 6:27 PM', windows: 1, withRavi: true },
    { day: 10, weekday: 'datesWed', name: 'datesUttaraDwitiya', time: '2:29 – 3:29 PM', windows: 2 },
    { day: 15, weekday: 'datesMon', name: 'datesRohiniSaptami', time: '6:28 – 7:28 AM', windows: 1, withRavi: true },
    { day: 24, weekday: 'datesWed', name: 'datesChitraDwitiya', time: '2:27 – 3:27 PM', windows: 2 },
  ] },
];

export const firstFood: DateRow[] = [
  { day: 14, weekday: 'datesMon', name: 'datesShravanaPanchami', time: '12:14 – 1:10 PM', windows: 2 },
  { day: 23, weekday: 'datesWed', name: 'datesRohiniChaturdashi', time: '2:11 – 3:08 PM', windows: 2 },
  { day: 25, weekday: 'datesFri', name: 'datesPunarvasuDwitiya', time: '6:39 – 7:36 AM', windows: 4 },
];
