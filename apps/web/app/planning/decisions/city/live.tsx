'use client';

import { useEffect, useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import type { CityCheckResponse } from '../../../../../api/src/consumer/city-check';
import { consumerFetch } from '../../../../lib/consumer-fetch';
import { useDailyView } from '../../../../lib/use-daily-view';
import { PlacePicker, type PlaceSelection } from '../../../more/me/place-picker';
import { CityView } from './view';

type Snapshot = { status: 'empty' | 'ready'; result?: CityCheckResponse['feed'] };
const empty: Snapshot = { status: 'empty' };

export function LiveCity({ locale, profileId, datesHref, selection, setSelection }: {
  locale: Locale;
  profileId: string;
  datesHref: string;
  selection?: { value: string; place: PlaceSelection };
  setSelection: (value?: { value: string; place: PlaceSelection }) => void;
}) {
  const c = catalogue(locale);
  const [city, setCity] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [offline, setOffline] = useState(false);
  const [snapshot, save] = useDailyView(empty, 'city-check:' + profileId, locale);

  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);

  useEffect(() => {
    if (!selection || offline || !navigator.onLine) return;
    const controller = new AbortController();
    setBusy(true);
    setError(false);
    void consumerFetch('decisions?lang=' + locale, {
      method: 'POST', cache: 'no-store', signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'city', selection: selection.place, profileId }),
    }).then(async response => {
      if (!response.ok) throw new Error(String(response.status));
      const result: CityCheckResponse = await response.json();
      if (controller.signal.aborted) return;
      if (result.profileId !== profileId) throw new Error('Profile changed');
      save({ status: 'ready', result: result.feed });
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    }).finally(() => {
      if (!controller.signal.aborted) setBusy(false);
    });
    return () => controller.abort();
  }, [selection, profileId, locale, offline, retry, save]);

  return <CityView locale={locale} datesHref={datesHref}
    result={offline || city === undefined || (!busy && selection && !error) ? snapshot.result : undefined}
    input={<>
      {offline && <p role="status">{c.offlineTitle}</p>}
      <fieldset disabled={offline} className="city-check-input">
        <PlacePicker locale={locale} label={c.planningCityLabel} placeholder={c.planningCityExample}
          value={city ?? selection?.value ?? snapshot.result?.city ?? ''} selection={selection?.place} savedCity={snapshot.result?.city}
          onChange={(value, next) => {
            setCity(value);
            setBusy(Boolean(next));
            setError(false);
            setSelection(next ? { value, place: next } : undefined);
          }} />
      </fieldset>
      {busy && !offline && <p role="status">{c.planningLiveLoading}</p>}
      {error && !offline && <p role="alert">{c.homeLiveError}{' '}
        <button type="button" onClick={() => setRetry(value => value + 1)}>{c.homeLiveRetry}</button>
      </p>}
    </>} />;
}
