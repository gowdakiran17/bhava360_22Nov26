'use client';

import { StateMessage } from '../../global-states';
import { useEffect, useRef, useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Sheet } from '@bhava360/ui';
import { onboardingCopy } from '../../welcome/onboarding-views';
import { consumer } from '../../signin/consumer';
import 'leaflet/dist/leaflet.css';
import './place-picker.css';

type Coordinates = { latitude: number; longitude: number };
export type PlaceSelection =
  | { place_id: string }
  | { place: { geoname_id: number } | Coordinates };
type Place = {
  id: string;
  city: string;
  label: string;
  name_kn: string;
  name_hi: string;
  iana_zone: string;
  selection: PlaceSelection;
};

function PinMap({ pick, label, unavailable }: {
  pick: (point: Coordinates) => void;
  label: string;
  unavailable: string;
}) {
  const element = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let dispose: (() => void) | undefined;
    let closed = false;
    void import('leaflet').then(L => {
      if (closed || !element.current) return;
      const map = L.map(element.current).setView([20.6, 79], 4);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      }).addTo(map);
      let marker: ReturnType<typeof L.circleMarker> | undefined;
      map.on('click', ({ latlng }: import('leaflet').LeafletMouseEvent) => {
        const point = latlng.wrap();
        if (marker) marker.setLatLng(point);
        else marker = L.circleMarker(point).addTo(map);
        pick({ latitude: Number(point.lat.toFixed(5)), longitude: Number(point.lng.toFixed(5)) });
      });
      dispose = () => { map.remove(); };
    }).catch(() => {
      if (!closed) setFailed(true);
    });
    return () => {
      closed = true;
      dispose?.();
    };
  }, [pick]);
  if (failed) return <p role="alert">{unavailable}</p>;
  return <div ref={element} role="region" aria-label={label} className="people-place-map" />;
}

export function PlacePicker({ locale, value, selection, savedCity, onChange, label: inputLabel, fieldLabel, placeholder, searchLabel, cityOnly = false }: {
  locale: Locale;
  value: string;
  selection?: PlaceSelection;
  savedCity?: string;
  label?: string;
  placeholder?: string;
  fieldLabel?: string;
  searchLabel?: string;
  cityOnly?: boolean;
  onChange: (value: string, selection?: PlaceSelection) => void;
}) {
  const c = catalogue(locale);
  const query = value.trim();
  const [result, setResult] = useState<{ query: string; rows: Place[] | null }>();
  const [manual, setManual] = useState(false);
  const [map, setMap] = useState(false);
  const [coordinates, setCoordinates] = useState<Coordinates>();
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const current = result?.query === query && !selection ? result : undefined;

  useEffect(() => {
    if (query.length < 2 || selection || query === savedCity) return;
    const abort = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const rows = await consumer<Place[]>(locale, 'places?q=' + encodeURIComponent(query), {
          signal: abort.signal,
        });
        if (!abort.signal.aborted) setResult({ query, rows });
      } catch {
        if (!abort.signal.aborted) setResult({ query, rows: null });
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      abort.abort();
    };
  }, [locale, query, savedCity, selection, value]);

  const label = (row: Place) => {
    const name = locale === 'kn' ? row.name_kn : locale === 'hi' ? row.name_hi : row.city;
    return (name || row.city) + (row.label?.slice(row.city.length) || '');
  };
  const lat = Number(latitude);
  const lon = Number(longitude);
  const typed = latitude.trim() && longitude.trim() && Number.isFinite(lat) && Number.isFinite(lon)
    && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
  const pin = coordinates ?? (typed ? { latitude: lat, longitude: lon } : undefined);

  return (
    <div className="people-place-picker">
      <label className="people-place">
        <span>{inputLabel ?? fieldLabel ?? searchLabel ?? (cityOnly ? c.homeFigPickCity : c.peopleBirthPlace)}</span>
        <input type="search" maxLength={120} autoComplete="off" value={value} placeholder={placeholder ?? searchLabel ?? c.peopleCity}
          onChange={event => {
            setResult(undefined);
            setManual(false);
            setMap(false);
            setCoordinates(undefined);
            setLatitude('');
            setLongitude('');
            onChange(event.target.value);
          }} />
      </label>
      {selection && <p>{value} ✓</p>}
      {current?.rows === null && <p role="alert">{c.unavailable}</p>}
      {current?.rows?.length === 0 && <div role="status"><StateMessage icon="pin" title={c.statePlaceTitle} body={c.statePlaceBody} /></div>}
      {!!current?.rows?.length && (
        <ul className="people-matches">
          {current.rows.map(row => (
            <li key={row.id}>
              <button type="button" onClick={() => onChange(label(row), row.selection ?? { place_id: row.id })}>
                <strong>{label(row)}</strong>
                <small>{row.iana_zone === 'Asia/Kolkata' ? c.peopleIndiaIst : row.iana_zone}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!cityOnly && !selection && current && (
        <>
          <button type="button" aria-expanded={manual} onClick={() => setManual(!manual)}>{c.peopleManualPlace}</button>
          {manual && (
            <div className="people-place-fallback">
              <p>{c.peopleNearestPlace}</p>
              <label>{c.peopleLatitude}
                <input inputMode="decimal" value={coordinates?.latitude ?? latitude}
                  onChange={event => {
                    setLatitude(event.target.value);
                    if (coordinates) setLongitude(String(coordinates.longitude));
                    setCoordinates(undefined);
                  }} />
              </label>
              <label>{c.peopleLongitude}
                <input inputMode="decimal" value={coordinates?.longitude ?? longitude}
                  onChange={event => {
                    setLongitude(event.target.value);
                    if (coordinates) setLatitude(String(coordinates.latitude));
                    setCoordinates(undefined);
                  }} />
              </label>
              <button type="button" aria-expanded={map} onClick={() => setMap(!map)}>{c.peoplePinMap}</button>
              {map && <PinMap pick={setCoordinates} label={c.peoplePinMap} unavailable={c.unavailable} />}
              <button type="button" disabled={!pin} onClick={() => {
                if (pin) onChange(pin.latitude + ', ' + pin.longitude, { place: pin });
              }}>{c.peopleUseCoordinates}</button>
            </div>
          )}
        </>
      )}
      <small>
        <a href="https://www.geonames.org/">GeoNames</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
      </small>
    </div>
  );
}

export function PlaceSearchSheet({ locale, onClose, onSelect }: {
  locale: Locale;
  onClose: () => void;
  onSelect: (label: string, selection: PlaceSelection) => void;
}) {
  const c = catalogue(locale), t = onboardingCopy(locale);
  const [query, setQuery] = useState('');
  return <Sheet open onClose={onClose} title={c.peopleBirthPlace} closeLabel={c.closeSheet}>
    <PlacePicker locale={locale} value={query} searchLabel={t('place-search.1')}
      onChange={(label, selection) => {
        if (selection) onSelect(label, selection);
        else setQuery(label);
      }} />
    <p className="onboarding-small">{t('place-search.8')}</p>
  </Sheet>;
}
