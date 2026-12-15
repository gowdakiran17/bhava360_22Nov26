'use client';

import { catalogue, formatCivilClock, type Locale } from '@bhava360/i18n';
import { localizedDateTime } from '../../../lib/time-range';
import { birthDate, precisions, type BirthDetails, type initialFields } from './family/fields';
import './birth-fields.css';

const range = (start: number, end: number) =>
  Array.from({ length: end - start + 1 }, (_, index) => String(start + index));
const days = range(1, 31),
  months = range(1, 12),
  hours = range(1, 12),
  hours24 = range(0, 23),
  minutes = range(0, 59);
export const precisionLabels = {
  known: 'peopleExact',
  approximate: 'peopleApproximate',
  unknown: 'peopleUnknown',
} as const;
const precisionHints = {
  known: 'peopleExactHint',
  approximate: 'peopleApproximateHint',
  unknown: 'peopleUnknownHint',
} as const;
export function SelectField({
  label,
  value,
  values,
  onChange,
  display = (item) => item,
  disabled = false,
}: {
  label: string;
  value: string;
  values: string[];
  onChange: (value: string) => void;
  display?: (item: string) => string;
  disabled?: boolean;
}) {
  return (
    <label className="people-select">
      <span>{label}</span>
      <select
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">—</option>
        {values.map((item) => (
          <option key={item} value={item}>
            {display(item)}
          </option>
        ))}
      </select>
    </label>
  );
}

type Props<K extends keyof BirthDetails> = {
  locale: Locale;
  fields: Pick<BirthDetails, K>;
  update: <T extends K>(key: T, value: (typeof initialFields)[T]) => void;
};

export function BirthDateFields({ locale, fields, update, label }: Props<'day' | 'month' | 'year'> & { label?: string }) {
  const c = catalogue(locale);
  const years = range(1900, new Date().getUTCFullYear()).reverse();
  // Keep previously saved dates selectable even if they fall outside the Add-profile range.
  if (fields.year && !years.includes(fields.year)) years.push(fields.year);
  const monthName = (month: string) =>
    localizedDateTime(locale, { month: 'long', timeZone: 'UTC' })(
      new Date(Date.UTC(2000, Number(month) - 1, 1)),
    );
  return (
    <fieldset className="people-birth-fieldset">
      <legend>{label ?? c.peopleBirthDate}</legend>
      <div className="people-three">
        <SelectField
          label={c.peopleDay}
          value={fields.day}
          values={days}
          onChange={(value) => update('day', value)}
        />
        <SelectField
          label={c.peopleMonth}
          value={fields.month}
          values={months}
          display={monthName}
          onChange={(value) => update('month', value)}
        />
        <SelectField
          label={c.peopleYear}
          value={fields.year}
          values={years}
          onChange={(value) => update('year', value)}
        />
      </div>
      {fields.year &&
        fields.month &&
        fields.day &&
        !birthDate(fields) && (
          <p role="alert">{c.peopleInvalidDate}</p>
        )}
    </fieldset>
  );
}

export function BirthTimeFields({ locale, fields, update, preview, label }: Props<'hour' | 'minute' | 'meridiem' | 'precision'> & { preview?: 'baby-names' | 'compatibility'; label?: string }) {
  const c = catalogue(locale);
  const unknown = fields.precision === 'unknown';
  const useLocalPeriods = locale !== 'en';
  const hour24 = fields.hour && fields.meridiem
    ? String(Number(fields.hour) % 12 + (fields.meridiem === 'PM' ? 12 : 0))
    : '';
  const options = preview ? precisions.filter(precision => precision !== 'approximate') : precisions;
  return (
    <>
      <fieldset className="people-birth-fieldset">
        <legend>
          {label ?? c.peopleBirthTime} {preview !== 'compatibility' && <small>{c.peopleIfKnown}</small>}
        </legend>
        <div className="people-three">
          <SelectField
            disabled={unknown}
            label={c.peopleHour}
            value={unknown ? '' : useLocalPeriods ? hour24 : fields.hour}
            values={useLocalPeriods ? hours24 : hours}
            display={useLocalPeriods ? value => formatCivilClock(locale, Number(value), '') : undefined}
            onChange={(value) => {
              if (!useLocalPeriods) return update('hour', value);
              const hour = Number(value);
              update('hour', value ? String(hour % 12 || 12) : '');
              update('meridiem', value ? (hour < 12 ? 'AM' : 'PM') : '');
            }}
          />
          <SelectField
            disabled={unknown}
            label={c.peopleMinute}
            value={unknown ? '' : fields.minute}
            values={minutes}
            display={(item) => item.padStart(2, '0')}
            onChange={(value) => update('minute', value)}
          />
          {!useLocalPeriods && <SelectField
            disabled={unknown}
            label={c.peopleMeridiem}
            value={unknown ? '' : fields.meridiem}
            values={['AM', 'PM']}
            onChange={(value) => update('meridiem', value)}
          />}
        </div>
      </fieldset>
      {preview !== 'compatibility' && <fieldset className="people-birth-fieldset">
        <legend>{c.peopleAccuracy}</legend>
        <div className="people-accuracy">
          {options.map((precision) => (
            <label key={precision}>
              <input
                type="radio"
                name="precision"
                value={precision}
                checked={fields.precision === precision}
                onChange={() => update('precision', precision)}
              />
              <span>
                <strong>{c[precisionLabels[precision]]}</strong>
                <small>{c[precisionHints[precision]]}</small>
              </span>
            </label>
          ))}
        </div>
      </fieldset>}
    </>
  );
}

export function BirthConsent({ label, checked, onChange }: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="people-consent">
      <input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} />
      <span>{label}</span>
    </label>
  );
}
