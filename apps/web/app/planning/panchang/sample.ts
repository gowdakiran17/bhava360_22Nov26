import type { catalogue } from '@bhava360/i18n';

export type Copy = ReturnType<typeof catalogue>;
export type OpenSheet = (title: string) => void;

export const asha = {
  id: 'Asha',
  name: 'Asha',
  birthDate: '1999-01-20',
  birthTime: '2:00 PM',
  birthPlace: 'Bengaluru',
  date: '2026-12-03',
  sunrise: '6:27 AM',
  sunset: '5:52 PM',
  moonset: '1:44 PM',
  moonrise: '2:20 AM',
  tithiStart: '10:53 PM',
  tithiEnd: '11:04 PM',
} as const;

export function formatTime(time: string, c: Copy) {
  return time.replace('AM', c.panAm).replace('PM', c.panPm);
}

export const profiles = [
  asha,
  ...['Ravi', 'Meera', 'Kabir', 'Dev'].map((name) => ({ id: name, name })),
];

export const week = [
  ['Mo', 30, 'steady'],
  ['Tu', 1, 'takeCare'],
  ['We', 2, 'steady'],
  ['Th', 3, 'takeCare'],
  ['Fr', 4, 'takeCare'],
  ['Sa', 5, 'supportive'],
  ['Su', 6, 'steady'],
] as const;

export const parts = [
  ['Tithi', '10'],
  ['Nakshatra', '★'],
  ['Yoga', '∞'],
  ['Karana', '½'],
  ['Vara', 'Th'],
] as const;

export const goodWindows = [
  ['Brahma', '4:46–5:37 AM', 'panBrahmaText', 'earlier'],
  ['Abhijit', '11:46 AM–12:32 PM', 'panAbhijitText', 'good'],
  ['Amrit', '4:08–5:48 AM', 'panAmritText', 'early'],
] as const;

export const quietWindows = [
  ['Rahu', '1:35–3:00 PM', 'panRahuText', 'quiet'],
  ['Yama', '6:27–7:53 AM', 'panRoutineTime', 'quiet'],
  ['Gulika', '9:18–10:44 AM', 'panRoutineTime', 'quiet'],
  ['Durmuhurta', '10:15–11:01 AM', 'panDurmuhurtaText', 'quiet'],
] as const;

export const festivals = [
  ['Ekadashi', 'panFri', 4],
  ['Amavasya', 'panTue', 8],
  ['Vivah', 'panMon', 14],
] as const;
