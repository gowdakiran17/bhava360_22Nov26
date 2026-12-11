import dataset from './baby-names.v4.json';

export type NameGender = 'boy' | 'girl' | 'unisex';

type NameSuggestion = {
  name: string;
  sounds: string[];
  gender: NameGender;
  meaning: string;
  origin?: string;
  source?: string;
  scriptForms?: string[];
};

export function loadNameSuggestions(): readonly NameSuggestion[] {
  return dataset.entries as NameSuggestion[];
}
