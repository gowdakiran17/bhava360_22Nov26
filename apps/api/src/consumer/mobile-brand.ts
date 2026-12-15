import { kbJson } from '@bhava360/core/kb-json';
import { glossaryTerm } from '@bhava360/interpretation';
import type { Locale } from '@bhava360/i18n';
import { starForSound } from './brand-sounds';
import { carSigns } from './car-reading';

type Stars = { resources: { 'vedic/nakshatras/catalog.yaml': { nakshatras: { id: string; number: number }[] } } };
export function mobilePlacement(sound: string, rising: number | null, locale: Locale) {
  const origin = starForSound(sound);
  const star = origin && kbJson<Stars>('admin/vedic').resources['vedic/nakshatras/catalog.yaml'].nakshatras
    .find(entry => entry.id === origin.star);
  if (!origin || !star) return null;
  const sign = Math.floor(((star.number - 1) * 4 + origin.pada - 1) / 9) + 1;
  return {
    star: glossaryTerm(star.id, locale) ?? star.id,
    pada: origin.pada,
    sign: glossaryTerm(carSigns[sign - 1].toLowerCase(), locale) ?? null,
    house: rising === null ? null : (sign - rising + 12) % 12 + 1,
  };
}
