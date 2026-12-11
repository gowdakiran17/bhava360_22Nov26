import type { Locale } from '@bhava360/i18n';
import { catalogue } from '@bhava360/i18n';
import { kbJson } from '@bhava360/core/kb-json';

const signs = [
  ['Mesha', 'Aries'], ['Vrishabha', 'Taurus'], ['Mithuna', 'Gemini'], ['Karka', 'Cancer'],
  ['Simha', 'Leo'], ['Kanya', 'Virgo'], ['Tula', 'Libra'], ['Vrishchika', 'Scorpio'],
  ['Dhanu', 'Sagittarius'], ['Makara', 'Capricorn'], ['Kumbha', 'Aquarius'], ['Meena', 'Pisces'],
] as const;

type Star = { id: string; number: number; name: string; lord: string };
type VedicKB = { resources: { 'vedic/nakshatras/catalog.yaml': { nakshatras: {
  id: string; number: number; name?: string; vimshottari_lord: string;
}[] } } };

export function padaSign(star: number, pada: number) {
  return Math.floor(((star - 1) * 4 + pada - 1) / 9) + 1;
}

function signName(sign: number, locale: Locale) {
  const [rashi, western] = signs[sign - 1];
  return { number: sign, rashi, name: catalogue(locale)[`chart${western}`] };
}

export function nameSoundReport(
  table: Record<string, string[]>, star: Star, moonSign: number, childPada: number | null,
  sounds: string[], soundAlike: boolean, locale: Locale,
) {
  const c = catalogue(locale);
  const starName = (slug: string, fallback: string) =>
    c[('names' + slug.replace(/(?:^|-)([a-z])/g, (_, letter: string) => letter.toUpperCase())) as keyof typeof c] ?? fallback;
  const catalogueRows = kbJson<VedicKB>('admin/vedic').resources['vedic/nakshatras/catalog.yaml'].nakshatras;
  const padas = catalogueRows.flatMap(row => {
    const slug = row.id.replace('vedic.nakshatras.', '');
    return (table[slug] ?? []).map((sound, index) => ({
      starId: 'vedic.nakshatras.' + slug, star: starName(slug, row.name ?? slug), pada: index + 1, sound,
      sign: signName(padaSign(row.number, index + 1), locale),
    }));
  });
  const starPadas = padas.filter(row => row.starId === star.id);
  const matches = padas.filter(row => sounds.includes(row.sound));
  const exact = matches.find(row => row.starId === star.id && row.pada === childPada);
  const sameStar = matches.find(row => row.starId === star.id);
  const inSign = matches.find(row => row.sign.number === moonSign);
  const namePada = exact ?? sameStar ?? inSign ?? matches[0] ?? null;
  const match = exact && !soundAlike ? 'exact' : sameStar && sameStar.pada !== childPada
    ? 'star' : inSign && !sameStar ? 'sign' : null;
  return {
    star: starName(star.id.replace('vedic.nakshatras.', ''), star.name), lord: star.lord,
    childPada, childSound: starPadas.find(row => row.pada === childPada)?.sound ?? null,
    moonSign: signName(moonSign, locale), padas: starPadas,
    namePada, match, sameStar: Boolean(sameStar), sameMoonSign: Boolean(inSign), soundAlike,
  };
}
