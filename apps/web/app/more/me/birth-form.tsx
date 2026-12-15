'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { accountPremiumCopy, catalogue, type Locale } from '@bhava360/i18n';
import { Button, Chip } from '@bhava360/ui';
import { consumerFetch } from '../../../lib/consumer-fetch';
import { BirthConsent, BirthDateFields, BirthTimeFields } from './birth-fields';
import { birthDate, birthTime, type BirthDetails, type initialFields } from './family/fields';
import { PlacePicker, type PlaceSelection } from './place-picker';
import { TimeChoiceSheet, type TimeChoice } from './time-choice-sheet';
import type { EditableBirth } from './profile';
import './me.css';

type Preview = {
  endpoint: 'baby-names' | 'compatibility';
  onResult: (result: unknown) => void;
  labels?: { date: string; time: string; place: string; submit: string };
  offline?: boolean;
};

export function birthPreviewRequest(endpoint: Preview['endpoint'], locale: Locale, input: {
  date: string | undefined;
  time: string | undefined;
  precision: BirthDetails['precision'];
  permission: boolean;
  place: PlaceSelection | undefined;
}) {
  const { date, time, precision, permission, place } = input;
  const requiresTime = endpoint === 'compatibility' || precision !== 'unknown';
  if (!date || !place || !permission || (requiresTime && !time)) return;
  return {
    path: endpoint + '?lang=' + locale,
    method: 'POST',
    body: { permission, local_date: date, ...(time && { local_time: time }), ...place },
  };
}

export function BirthForm({ profile, locale, savedCity, onSave, preview }: { locale: Locale } & (
  | { profile: EditableBirth; savedCity?: string; onSave: () => void; preview?: never }
  | { profile?: never; savedCity?: never; onSave?: never; preview: Preview }
)) {
  const c = catalogue(locale);
  const t = accountPremiumCopy[locale];
  const [name, setName] = useState(profile?.display_name ?? '');
  const [gender, setGender] = useState(profile?.gender ?? null);
  const inFlight = useRef<AbortController | null>(null);
  useEffect(() => () => inFlight.current?.abort(), []);
  const [fields, setFields] = useState<BirthDetails>(() => {
    const [year = '', month, day] = profile?.local_date?.split('-') ?? [];
    const [hour, minute] = profile?.local_time?.split(':').map(Number) ?? [];
    return {
      year, month: month ? String(Number(month)) : '', day: day ? String(Number(day)) : '',
      hour: hour === undefined ? '' : String(hour % 12 || 12),
      minute: minute === undefined ? '' : String(minute),
      meridiem: hour === undefined ? '' : hour < 12 ? 'AM' : 'PM',
      precision: profile?.time_precision ?? 'known',
    };
  });
  const update = <K extends keyof BirthDetails>(key: K, value: (typeof initialFields)[K]) =>
    setFields(previous => ({ ...previous, [key]: value }));
  const [city, setCity] = useState(savedCity ?? '');
  const [place, setPlace] = useState<PlaceSelection>();
  const needsPlace = Boolean(city.trim() && city !== savedCity && !place);
  const [chooseTime, setChooseTime] = useState(false);
  const [permission, setPermission] = useState(false);
  const [pending, setPending] = useState(false);
  const [savedAt, setSavedAt] = useState(0);
  useEffect(() => {
    if (!savedAt) return;
    const timeout = window.setTimeout(() => setSavedAt(0), 4500);
    return () => window.clearTimeout(timeout);
  }, [savedAt]);
  const [error, setError] = useState('');
  const date = birthDate(fields);
  const time = birthTime(fields);
  const { precision } = fields;
  const editRequest = profile && date && (time || precision === 'unknown') ? {
    path: 'profiles/' + encodeURIComponent(profile.id),
    method: 'PATCH',
    body: { local_date: date, time_precision: precision, ...(time && { local_time: time }),
      ...(profile.display_name !== undefined && { display_name: name.trim(), gender }), ...place },
  } : undefined;
  const submission = preview
    ? birthPreviewRequest(preview.endpoint, locale, { date, time, precision, permission, place })
    : editRequest;
  const blocked = preview?.offline || pending || (profile?.display_name !== undefined && !name.trim()) || needsPlace;

  async function save(choice?: TimeChoice) {
    if (blocked || !submission) return;
    setPending(true);
    setError('');
    const request = new AbortController();
    inFlight.current = request;
    try {
      const response = await consumerFetch(submission.path, {
        method: submission.method,
        signal: request.signal,
        headers: { 'content-type': 'application/json', 'accept-language': locale },
        body: JSON.stringify({ ...submission.body, ...(choice && { disambiguation: choice }) }),
      });
      if (!response.ok) {
        const failure = await response.json().catch(() => null);
        if (request.signal.aborted) return;
        setChooseTime(failure?.error === 'chooseTime');
        if (failure?.error !== 'chooseTime') setError(failure?.message ?? c.meLaneRetry);
        return;
      }
      if (preview) {
        const result = await response.json();
        if (!request.signal.aborted) preview.onResult(result);
      } else if (!request.signal.aborted) {
        setSavedAt(Date.now());
        onSave();
      }
    } catch {
      if (!request.signal.aborted) setError(c.meLaneRetry);
    } finally {
      if (!request.signal.aborted) setPending(false);
    }
  }
  return (
    <><form className="me-sheet-form" onSubmit={(event: FormEvent) => { event.preventDefault(); void save(); }}
      onChange={() => setChooseTime(false)}>
      {profile?.display_name !== undefined && <label className="account-fields">
        {c.dsName}<input value={name} maxLength={120} required onChange={event => setName(event.target.value)} />
      </label>}
      <BirthDateFields label={preview?.labels?.date} locale={locale} fields={fields} update={update} />
      <BirthTimeFields label={preview?.labels?.time} locale={locale} fields={fields} update={update} preview={preview?.endpoint} />
      <PlacePicker fieldLabel={preview?.labels?.place} locale={locale} value={city} selection={place} savedCity={savedCity}
        onChange={(value, selection) => { setCity(value); setPlace(selection); }} />
      {profile?.display_name !== undefined && <>
        <fieldset><legend>{t['edit-profile.3']}</legend>
          <div className="account-chips">
            <Chip selected={gender === 'female'} onClick={() => setGender('female')}>{t['edit-profile.4']}</Chip>
            <Chip selected={gender === 'male'} onClick={() => setGender('male')}>{t['edit-profile.5']}</Chip>
            <Chip selected={gender === null} onClick={() => setGender(null)}>{t['edit-profile.6']}</Chip>
          </div>
        </fieldset>
        <div className="account-notice"><strong>{t['edit-profile.7']}</strong><p>{t['edit-profile.8']}</p></div>
      </>}
      {preview && <BirthConsent label={c.birthPreviewPermission} checked={permission} onChange={setPermission} />}
      {error && <p role="alert">{error}</p>}
      <Button type="submit" disabled={blocked || chooseTime || !submission}>{preview ? preview.labels?.submit ?? c.birthPreviewSubmit : c.meLaneSave}</Button>
    </form>
    {chooseTime && time && <TimeChoiceSheet locale={locale} time={time} pending={pending}
      onClose={() => setChooseTime(false)} onConfirm={save} />}
    </>
  );
}
