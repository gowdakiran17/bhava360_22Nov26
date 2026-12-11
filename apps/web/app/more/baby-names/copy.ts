import { catalogue } from '@bhava360/i18n';

export type Copy = ReturnType<typeof catalogue>;

export const styles = [
  'namesClassical',
  'namesTraditional',
  'namesModern',
] as const;
export const origins = ['namesSanskrit', 'namesKannada', 'namesOther'] as const;

export const languages = { en: 'english', kn: 'kannada', hi: 'hindi' } as const;

export function format(text: string, values: Record<string, string | number>) {
  return text.replace(/\{(\w+)\}/g, (match, key) =>
    String(values[key] ?? match),
  );
}

export const starKeys = [
  'namesAshwini',
  'namesBharani',
  'namesKrittika',
  'namesRohini',
  'namesMrigashira',
  'namesArdra',
  'namesPunarvasu',
  'namesPushya',
  'namesAshlesha',
  'namesMagha',
  'namesPurvaPhalguni',
  'namesUttaraPhalguni',
  'namesHasta',
  'namesChitra',
  'namesSwati',
  'namesVishakha',
  'namesAnuradha',
  'namesJyeshtha',
  'namesMula',
  'namesPurvaAshadha',
  'namesUttaraAshadha',
  'namesShravana',
  'namesDhanishta',
  'namesShatabhisha',
  'namesPurvaBhadrapada',
  'namesUttaraBhadrapada',
  'namesRevati',
] as const satisfies readonly (keyof Copy)[];
