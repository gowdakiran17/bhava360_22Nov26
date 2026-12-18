import { catalogue, type Locale } from '@bhava360/i18n';
import { reading } from '@bhava360/interpretation';
import { invalid } from './common';

const directions = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];

export function buildHouseCheck(profileId: string, body: Record<string, unknown>, locale: Locale,
  access: { vastu: boolean; numerology: boolean; approved: ReadonlySet<string> }) {
  const { facing, number, month } = body;
  if (body.profileId !== profileId || typeof facing !== 'string' || !directions.includes(facing)
    || typeof number !== 'string' || !/^\d{1,24}$/.test(number) || !/[1-9]/.test(number)
    || typeof month !== 'string' || !/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month)) return invalid();
  const c = catalogue(locale);
  const line = (system: 'vastu' | 'numerology', id: string) =>
    access[system] && access.approved.has(id) ? reading(system, id, locale) : undefined;
  // A door bearing does not establish a room sector or a doorway pada.
  const entrance = (facing === 'north' && line('vastu', 'vastu.entrances.north'))
    || line('vastu', 'vastu.entrances.check-house-relocation-dwelling-facing');
  const root = 1 + ([...number].reduce((sum, digit) => sum + Number(digit), 0) - 1) % 9;
  const numberReading = line('numerology', 'numerology.ank-jyotish.root-' + root);
  const end = new Date(month + '-01T00:00:00Z');
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  return {
    profileId,
    entrance: entrance || c.houseUnavailable,
    observation: facing.endsWith('east') ? c.houseMorning : facing.endsWith('west') ? c.houseEvening : c.houseLight,
    numberReading: numberReading ?? null,
    from: month + '-01', to: end.toISOString().slice(0, 10),
  };
}

export type HouseResponse = ReturnType<typeof buildHouseCheck>;
