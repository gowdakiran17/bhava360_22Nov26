import { catalogue } from './catalogue';

const separator = /^[\p{White_Space}.'’-]$/u;
function invalid(): never {
  throw new RangeError('Confirm the intended Latin spelling');
}

export function latinLetters(value: string) {
  if (typeof value !== 'string') invalid();
  let letters = '';
  for (const c of value.normalize('NFC')) {
    if (/^[A-Za-z]$/.test(c)) letters += c.toUpperCase();
    else if (!separator.test(c)) invalid();
  }
  if (!letters) invalid();
  return letters;
}

export class UnsupportedNameCharacter extends RangeError {
  constructor(readonly character: string) {
    super('Name character cannot be transliterated');
  }
}

/** A preview is never passed to a letter map by this function. */
export function previewNumerologyName(value: string, script: 'hi' | 'kn') {
  const { scheme, scripts } = catalogue().transliteration;
  if (typeof value !== 'string' || !Object.hasOwn(scripts, script)) invalid();
  const s = scripts[script],
    chars = [...value.normalize('NFC')];
  let spelling = '';
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (s.consonants[c]) {
      let consonant = s.consonants[c],
        vowel = 'A';
      if (chars[i + 1] === s.nukta) {
        const combined = s.nukta_consonants[c];
        if (!combined) throw new UnsupportedNameCharacter(c + s.nukta);
        consonant = combined;
        i++;
      }
      if (chars[i + 1] === s.virama) {
        i++;
        vowel = '';
        if (chars[i + 1] === '\u200c' || chars[i + 1] === '\u200d') i++;
      } else if (s.signs[chars[i + 1]]) vowel = s.signs[chars[++i]];
      spelling += consonant + vowel;
    } else if (s.vowels[c]) spelling += s.vowels[c];
    else if (s.marks[c] && /[A-Z]$/.test(spelling)) spelling += s.marks[c];
    else if (separator.test(c)) spelling += c;
    else throw new UnsupportedNameCharacter(c);
  }
  latinLetters(spelling);
  return { scheme, script, spelling, requiresConfirmation: true } as const;
}
