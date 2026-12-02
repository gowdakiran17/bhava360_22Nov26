import { catalogue, type Locale } from '@bhava360/i18n';

export type Copy = ReturnType<typeof catalogue>;
export type NameKey = keyof Copy;

export const stars = [
  ['namesAshwini', 'Chu – La'],
  ['namesBharani', 'Li – Lo'],
  ['namesKrittika', 'A – E'],
  ['namesRohini', 'O – Vu'],
  ['namesMrigashira', 'Ve – Ki'],
  ['namesArdra', 'Ku – Chha'],
  ['namesPunarvasu', 'Ke – Hi'],
  ['namesPushya', 'Hu – Da'],
  ['namesAshlesha', 'Di – Do'],
  ['namesMagha', 'Ma – Me'],
  ['namesPurvaPhalguni', 'Mo – Tu'],
  ['namesUttaraPhalguni', 'Te – Pi'],
  ['namesHasta', 'Pu – Tha'],
  ['namesChitra', 'Pe – Ri'],
  ['namesSwati', 'Ru – Ta'],
  ['namesVishakha', 'Ti – To'],
  ['namesAnuradha', 'Na – Ne'],
  ['namesJyeshtha', 'No – Yu'],
  ['namesMula', 'Ye – Bhi'],
  ['namesPurvaAshadha', 'Bhu – Dha'],
  ['namesUttaraAshadha', 'Bhe – Ji'],
  ['namesShravana', 'Khi – Kho'],
  ['namesDhanishta', 'Ga – Ge'],
  ['namesShatabhisha', 'Go – Su'],
  ['namesPurvaBhadrapada', 'Se – Di'],
  ['namesUttaraBhadrapada', 'Du – Na'],
  ['namesRevati', 'De – Chi'],
] as const satisfies readonly (readonly [NameKey, string])[];

export const dueWeek = [
  ['namesShatabhisha', 'namesWeekFirst', 'Go · Sa · Si · Su'],
  ['namesPurvaBhadrapada', 'namesWeekSecond', 'Se · So · Da · Di'],
  ['namesUttaraBhadrapada', 'namesWeekThird', 'Du · Tha · Jha · Na'],
  ['namesRevati', 'namesWeekFourth', 'De · Do · Cha · Chi'],
  ['namesAshwini', 'namesWeekFifth', 'Chu · Che · Cho · La'],
  ['namesBharani', 'namesWeekSixth', 'Li · Lu · Le · Lo'],
  ['namesKrittika', 'namesWeekSeventh', 'A · I · U · E'],
  ['namesRohini', 'namesWeekEighth', 'O · Va · Vi · Vu'],
] as const satisfies readonly (readonly [NameKey, NameKey, string])[];

export const padas = [
  { n: 1, sound: 'Pe', kn: 'ಪೇ' },
  { n: 2, sound: 'Po', kn: 'ಪೋ' },
  { n: 3, sound: 'Ra', kn: 'ರಾ' },
  { n: 4, sound: 'Ri', kn: 'ರೀ' },
] as const;

export const sample = Object.freeze({
  pada: padas[2],
  star: 'namesChitra',
  sound: { en: 'Ra', kn: 'ರಾ', hi: 'रा' },
  birthNumber: 7,
} as const);

export const styles = [
  'namesClassical',
  'namesTraditional',
  'namesModern',
] as const;
export const origins = ['namesSanskrit', 'namesKannada', 'namesOther'] as const;
type Style = (typeof styles)[number];
type Origin = (typeof origins)[number];
type Pada = (typeof padas)[number]['n'];

type EntryData = {
  en: string;
  kn: string;
  hi: string;
  meaning: NameKey;
  style: Style;
  origin: Origin;
  pada: Pada;
};

export const names = [
  {
    en: 'Ponnappa',
    kn: 'ಪೊನ್ನಪ್ಪ',
    hi: 'पोन्नप्पा',
    meaning: 'namesPonnappaMeaning',
    style: 'namesTraditional',
    origin: 'namesKannada',
    pada: 2,
  },
  {
    en: 'Rachit',
    kn: 'ರಚಿತ್',
    hi: 'रचित',
    meaning: 'namesRachitMeaning',
    style: 'namesModern',
    origin: 'namesSanskrit',
    pada: 3,
  },
  {
    en: 'Raghav',
    kn: 'ರಾಘವ',
    hi: 'राघव',
    meaning: 'namesRaghavMeaning',
    style: 'namesClassical',
    origin: 'namesSanskrit',
    pada: 3,
  },
  {
    en: 'Raghu',
    kn: 'ರಘು',
    hi: 'रघु',
    meaning: 'namesRaghuMeaning',
    style: 'namesClassical',
    origin: 'namesSanskrit',
    pada: 3,
  },
  {
    en: 'Rajeev',
    kn: 'ರಾಜೀವ',
    hi: 'राजीव',
    meaning: 'namesRajeevMeaning',
    style: 'namesClassical',
    origin: 'namesSanskrit',
    pada: 3,
  },
  {
    en: 'Rakshit',
    kn: 'ರಕ್ಷಿತ್',
    hi: 'रक्षित',
    meaning: 'namesRakshitMeaning',
    style: 'namesTraditional',
    origin: 'namesSanskrit',
    pada: 3,
  },
  {
    en: 'Ranga',
    kn: 'ರಂಗ',
    hi: 'रंग',
    meaning: 'namesRangaMeaning',
    style: 'namesTraditional',
    origin: 'namesKannada',
    pada: 3,
  },
  {
    en: 'Ranna',
    kn: 'ರನ್ನ',
    hi: 'रन्न',
    meaning: 'namesRannaMeaning',
    style: 'namesClassical',
    origin: 'namesKannada',
    pada: 3,
  },
  {
    en: 'Ranvir',
    kn: 'ರಣವೀರ್',
    hi: 'रणवीर',
    meaning: 'namesRanvirMeaning',
    style: 'namesTraditional',
    origin: 'namesSanskrit',
    pada: 3,
  },
  {
    en: 'Rasik',
    kn: 'ರಸಿಕ',
    hi: 'रसिक',
    meaning: 'namesRasikMeaning',
    style: 'namesTraditional',
    origin: 'namesSanskrit',
    pada: 3,
  },
  {
    en: 'Raunak',
    kn: 'ರೌನಕ್',
    hi: 'रौनक',
    meaning: 'namesRaunakMeaning',
    style: 'namesModern',
    origin: 'namesOther',
    pada: 3,
  },
  {
    en: 'Raveen',
    kn: 'ರವೀನ್',
    hi: 'रवीन',
    meaning: 'namesRaveenMeaning',
    style: 'namesModern',
    origin: 'namesSanskrit',
    pada: 3,
  },
  {
    en: 'Ravindra',
    kn: 'ರವೀಂದ್ರ',
    hi: 'रवीन्द्र',
    meaning: 'namesRavindraMeaning',
    style: 'namesTraditional',
    origin: 'namesSanskrit',
    pada: 3,
  },
  {
    en: 'Rishi',
    kn: 'ಋಷಿ',
    hi: 'ऋषि',
    meaning: 'namesRishiMeaning',
    style: 'namesClassical',
    origin: 'namesSanskrit',
    pada: 4,
  },
  {
    en: 'Ritvik',
    kn: 'ಋತ್ವಿಕ್',
    hi: 'ऋत्विक',
    meaning: 'namesRitvikMeaning',
    style: 'namesClassical',
    origin: 'namesSanskrit',
    pada: 4,
  },
  {
    en: 'Riyan',
    kn: 'ರಿಯಾನ್',
    hi: 'रियान',
    meaning: 'namesRiyanMeaning',
    style: 'namesModern',
    origin: 'namesOther',
    pada: 4,
  },
] as const satisfies readonly EntryData[];

export type Entry = (typeof names)[number];
export type Name = Entry['en'];
export type DetailName = 'Rajeev' | 'Raghav';

const byName = Object.fromEntries(names.map((entry) => [entry.en, entry])) as {
  [N in Name]: Extract<Entry, { en: N }>;
};
export const shortlist = [
  byName.Raghav,
  byName.Rajeev,
  byName.Ranna,
  byName.Rishi,
] as const;
export const compareNames = [
  byName.Rajeev,
  byName.Ranna,
  byName.Raghav,
] as const;
export const numbers = {
  Rajeev: { chaldean: 2, pythagorean: 7, fit: 'dsHarmonious' },
  Ranna: { chaldean: 5, pythagorean: 3, fit: 'dsNeutral' },
  Raghav: { chaldean: 9, pythagorean: 3, fit: 'dsDifferent' },
  Rishi: { fit: 'dsNeutral' },
} as const;
export const details = {
  Rajeev: {
    entry: byName.Rajeev,
    pronunciation: 'raa-JEEV',
    numbers: numbers.Rajeev,
    fitText: 'namesHarmoniousText',
  },
  Raghav: {
    entry: byName.Raghav,
    pronunciation: 'RAA-ghav',
    numbers: numbers.Raghav,
    fitText: 'namesDifferentText',
  },
} as const;

export const languages = {
  en: catalogue('en').english,
  kn: catalogue('kn').kannada,
  hi: catalogue('hi').namesHindi,
};

export function format(text: string, values: Record<string, string | number>) {
  return text.replace(/\{(\w+)\}/g, (match, key) =>
    String(values[key] ?? match),
  );
}

export function birthSummary(c: Copy) {
  return format(c.namesBornSummary, {
    date: c.namesBirthDate,
    time: c.namesBirthTime,
    place: c.namesBengaluru,
  });
}

export function sharePreview(locale: Locale, meanings: boolean) {
  const c = catalogue(locale);
  return [
    c.namesShareIntroText,
    ...shortlist.map(
      (entry, i) =>
        i +
        1 +
        '. ' +
        entry[locale] +
        (meanings ? ': ' + c[entry.meaning] : ''),
    ),
    c.namesShareEndText,
  ].join('\n');
}
