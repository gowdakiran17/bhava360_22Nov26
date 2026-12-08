import dataset from './baby-names.v1.json';

export type NameGender = 'boy' | 'girl' | 'unisex';

type NameSuggestion = {
  name: string;
  sounds: string[];
  gender: NameGender;
  meaning: string;
  origin?: string;
  source?: string;
};

export function loadNameSuggestions(): readonly NameSuggestion[] {
  return dataset.entries as NameSuggestion[];
}
