'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Button } from '@bhava360/ui';
import { consumerFetch } from '../../../lib/consumer-fetch';
import { consumer } from '../../signin/consumer';
import type { EditableBirth } from './profile';
import './me.css';

type Place = { id: string; city: string; name_kn?: string; name_hi?: string };

type Preview = { endpoint: 'baby-names' | 'compatibility'; onResult: (result: unknown) => void };

export function BirthForm({ profile, locale, savedCity, onSave, preview }: { locale: Locale } & (
  | { profile: EditableBirth; savedCity?: string; onSave: () => void; preview?: never }
  | { profile?: never; savedCity?: never; onSave?: never; preview: Preview }
)) {
  const c = catalogue(locale);
  const inFlight = useRef<AbortController | null>(null);
  useEffect(() => () => inFlight.current?.abort(), []);
  const [date, setDate] = useState(profile?.local_date?.split('-').reverse().join('/') ?? '');
  const [time, setTime] = useState(profile?.local_time?.slice(0, 5) ?? '');
  const [precision, setPrecision] = useState(profile?.time_precision ?? (preview?.endpoint === 'baby-names' ? 'unknown' : 'known'));
  const [city, setCity] = useState(savedCity ?? '');
  const [place, setPlace] = useState<Place>();
  const needsPlace = Boolean(city.trim() && city !== savedCity && !place);
  const [places, setPlaces] = useState<Place[]>();
  const [choice, setChoice] = useState('');
  const [chooseTime, setChooseTime] = useState(false);
  const [permission, setPermission] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const blocked = pending || needsPlace || Boolean(preview && (!place || !permission)) || (chooseTime && !choice);
  const placeName = (row: Place) => (locale === 'hi' ? row.name_hi : locale === 'kn' ? row.name_kn : row.city) || row.city;
  async function search() {
    setPending(true);
    setError('');
    try {
      setPlaces(await consumer<Place[]>(locale, 'places?q=' + encodeURIComponent(city.trim())));
    } catch {
      setError(c.meLaneRetry);
    } finally {
      setPending(false);
    }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (blocked) return;
    const iso = date.trim().split('/').reverse().join('-');
    const parsed = new Date(iso + 'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || !Number.isFinite(+parsed) || parsed.toISOString().slice(0, 10) !== iso) {
      setError(c.peopleInvalidDate);
      return;
    }
    if (precision !== 'unknown' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time.trim())) {
      setError(c.meBirthClockError);
      return;
    }
    setPending(true);
    setError('');
    const request = new AbortController();
    inFlight.current = request;
    try {
      const response = await consumerFetch(preview ? preview.endpoint + '?lang=' + locale : 'profiles/' + encodeURIComponent(profile.id), {
        method: preview ? 'POST' : 'PATCH',
        signal: request.signal,
        headers: { 'content-type': 'application/json', 'accept-language': locale },
        body: JSON.stringify({
          local_date: iso, ...(preview ? { permission } : { time_precision: precision }),
          ...(precision !== 'unknown' && { local_time: time.trim() }),
          ...(place && { place_id: place.id }),
          ...(choice && { disambiguation: choice }),
        }),
      });
      if (!response.ok) {
        const failure = await response.json().catch(() => null);
        if (request.signal.aborted) return;
        setChooseTime(failure?.error === 'chooseTime');
        setError(failure?.message ?? c.meLaneRetry);
        return;
      }
      if (preview) {
        const result = await response.json();
        if (!request.signal.aborted) preview.onResult(result);
      } else if (!request.signal.aborted) onSave();
    } catch {
      if (!request.signal.aborted) setError(c.meLaneRetry);
    } finally {
      if (!request.signal.aborted) setPending(false);
    }
  }
  return (
    <form className="me-sheet-form" onSubmit={save} onChange={() => { setChoice(''); setChooseTime(false); }}>
      <label>{c.peopleBirthDate}
        <input required value={date} maxLength={10} aria-describedby="me-birth-date-hint"
          onChange={event => setDate(event.target.value)} />
      </label>
      <small id="me-birth-date-hint">{c.meBirthDateHint}</small>
      <fieldset>
        <legend>{c.peopleBirthTime}</legend>
        {preview?.endpoint !== 'compatibility' && <select aria-label={c.meLaneTimePrecision} value={precision} onChange={event => setPrecision(event.target.value as EditableBirth['time_precision'])}>
          <option value="known">{c.peopleExact}</option>
          {!preview && <option value="approximate">{c.peopleApproximate}</option>}
          <option value="unknown">{c.peopleUnknown}</option>
        </select>}
        {precision !== 'unknown' && <>
          <input aria-label={c.peopleBirthTime} aria-describedby="me-birth-time-hint" required
            value={time} maxLength={5} onChange={event => setTime(event.target.value)} />
          <small id="me-birth-time-hint">{c.meBirthClockHint}</small>
        </>}
      </fieldset>
      <label>{c.peopleBirthPlace}
        <input value={city} onChange={event => { setCity(event.target.value); setPlace(undefined); setPlaces(undefined); }} />
      </label>
      {needsPlace && city.trim().length >= 2 && <Button type="button" disabled={pending} onClick={search}>{c.meLaneFindPlace}</Button>}
      {places && !places.length && <p>{c.peopleNoPlace}</p>}
      {places?.map(row => <Button type="button" key={row.id} onClick={() => {
        setPlace(row); setCity(placeName(row)); setPlaces(undefined);
      }}>{placeName(row)}</Button>)}
      {chooseTime && <label>{c.peopleTimeChoice}
        <select value={choice} onChange={event => { event.stopPropagation(); setChoice(event.target.value); }} required>
          <option value="">{c.peopleTimeChoice}</option>
          <option value="earlier">{c.peopleEarlier}</option>
          <option value="later">{c.peopleLater}</option>
        </select>
      </label>}
      {preview && <label>
        <input type="checkbox" checked={permission} onChange={event => setPermission(event.target.checked)} />
        {c.birthPreviewPermission}
      </label>}
      {error && <p role="alert">{error}</p>}
      <Button type="submit" disabled={blocked}>{preview ? c.birthPreviewSubmit : c.meLaneSave}</Button>
    </form>
  );
}
