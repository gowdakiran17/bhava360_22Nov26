'use client';

import { consumerFetch } from '../../../lib/consumer-fetch';
import { useEffect, useRef, useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import type { NewClothesDTO } from '../../../../api/src/consumer/new-clothes';
import { downloadCalendar } from '../../ask/calendar';
import { clothesDisplay } from './display';
import { NewClothes } from './new-clothes';

type View = {
  state: 'loading' | 'empty' | 'error' | 'ready';
  data: NewClothesDTO | null;
  profiles: { id: string; name: string }[];
  active: string | null;
  signedOut?: boolean;
};
const initial: View = { state: 'loading', data: null, profiles: [], active: null };

async function get<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await consumerFetch(path, { cache: 'no-store', signal });
  if (!response.ok) throw response.status;
  return response.json();
}

export function LiveNewClothes({ locale, keepLocale, compact, day, date }: {
  locale: Locale;
  keepLocale: boolean;
  compact?: boolean;
  day?: string;
  date?: string;
}) {
  const [view, setView] = useState<View>(initial);
  const [revision, refresh] = useState(0);
  const request = useRef<AbortController | null>(null);
  const switching = useRef<AbortController | null>(null);

  function failure(error: unknown) {
    setView(previous => error === 401
      ? { ...initial, state: 'empty', signedOut: true }
      : { ...previous, data: null, state: error === 409 ? 'empty' : 'error' });
  }

  useEffect(() => {
    if (switching.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    request.current = controller;
    async function load() {
      setView(previous => ({ ...previous, state: 'loading', data: null }));
      try {
        // Use a new cache key for responses that include the purchase windows.
        const params = new URLSearchParams({ lang: locale, v: '2' });
        if (day !== undefined) params.set('day', day);
        if (date !== undefined) params.set('date', date);
        const path = 'new-clothes?' + params.toString();
        for (let attempt = 0; attempt < 2; attempt++) {
          const session = await get<{ active_profile_id: string | null }>('session', signal);
          const profiles = await get<{ id: string; display_name: string }[]>('profiles', signal);
          if (signal.aborted) return;
          const base = { active: session.active_profile_id, profiles: profiles.map(row => ({ id: row.id, name: row.display_name })) };
          setView({ ...base, data: null, state: base.active ? 'loading' : 'empty' });
          if (!base.active) return;
          const data = await get<NewClothesDTO>(path, signal);
          if (signal.aborted) return;
          if (data.profileId !== base.active) continue;
          setView({ ...base, data, state: data.feed ? 'ready' : 'empty' });
          return;
        }
        failure(409);
      } catch (error) {
        if (!signal.aborted) failure(error);
      }
    }
    void load();
    return () => controller.abort();
  }, [revision, locale, day, date]);

  useEffect(() => () => switching.current?.abort(), []);

  async function select(id: string) {
    if (switching.current || id === view.active) return;
    request.current?.abort();
    const controller = new AbortController();
    switching.current = controller;
    setView(previous => ({ ...previous, active: null, data: null, state: 'loading' }));
    try {
      const response = await consumerFetch('profiles/' + encodeURIComponent(id) + '/switch', {
        method: 'POST', cache: 'no-store', signal: controller.signal,
      });
      if (!response.ok) throw response.status;
      if (!controller.signal.aborted) refresh(value => value + 1);
    } catch (error) {
      if (!controller.signal.aborted) failure(error);
    } finally {
      switching.current = null;
    }
  }

  const c = catalogue(locale);
  const display = clothesDisplay(locale, view.data);
  const placeCopy = compact ? c.clothesPanchangPlaceFor : c.homeTimesPlaceFor;
  function openDay(day: string) {
    const params = new URLSearchParams({ day });
    if (keepLocale) params.set('lang', locale);
    window.location.assign('/planning/new-clothes/panchang?' + params.toString());
  }
  const localDate = view.data?.feed?.day.date;
  const best = view.data?.feed?.verdict;
  const calendar = best ? (reminder: boolean) => downloadCalendar({
    startUtc: new Date(best.startLocal).toISOString(),
    endUtc: new Date(best.endLocal).toISOString(),
  }, c.clothesPurchaseTiming, 'purchase-' + best.startLocal, reminder) : undefined;
  const live = {
    ...view,
    select,
    retry: () => refresh(value => value + 1),
    openDay,
    calendar,
    moveDay: localDate ? (offset: number) => {
      const target = new Date(localDate + 'T12:00:00Z');
      target.setUTCDate(target.getUTCDate() + offset);
      openDay(target.toISOString().slice(0, 10));
    } : undefined,
  };
  const props = {
    locale, keepLocale, live, unavailableDay: view.data?.unavailableDay,
    place: display.city ? placeCopy.replace('{place}', display.city) : '',
  };
  return compact
    ? <NewClothes {...props} view="good" content={display.compact} />
    : <NewClothes {...props} view="plan" content={display.plan} />;
}
