import type { PlaceSelection } from '../place-picker';

export const relations = [
  'partner',
  'parent',
  'sibling',
  'child',
  'friend',
  'other',
] as const;
export const precisions = ['known', 'approximate', 'unknown'] as const;
export type Precision = (typeof precisions)[number];
export type Relation = (typeof relations)[number];

export const initialFields = {
  name: '',
  relation: '' as Relation | '',
  day: '',
  month: '',
  year: '',
  hour: '',
  minute: '',
  meridiem: '',
  precision: '' as Precision | '',
  consent: false,
};

export function birthDate({ year, month, day }: typeof initialFields) {
  if (!year || !month || !day) return;
  const date = [year, month.padStart(2, '0'), day.padStart(2, '0')].join('-');
  const parsed = new Date(date + 'T00:00:00Z');
  if (Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === date)
    return date;
}

export function birthPayload(fields: typeof initialFields, place?: string | PlaceSelection) {
  const { hour, minute, meridiem, precision, consent, relation } = fields;
  const name = fields.name.trim();
  const date = birthDate(fields);
  if (!name || !relation || !place || !consent || !precision || !date) return;
  if (precision !== 'unknown' && (!hour || !minute || !meridiem)) return;
  const hours = String(
    (Number(hour) % 12) + (meridiem === 'PM' ? 12 : 0),
  ).padStart(2, '0');
  return {
    display_name: name,
    relation,
    adult_permission: consent,
    local_date: date,
    local_time:
      precision === 'unknown' ? '12:00' : hours + ':' + minute.padStart(2, '0'),
    time_precision: precision,
    ...(typeof place === 'string' ? { place_id: place } : place),
  };
}
