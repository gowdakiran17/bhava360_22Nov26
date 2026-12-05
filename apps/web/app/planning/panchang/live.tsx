'use client';

import { useDailyView } from '../../../lib/use-daily-view';
import { consumerFetch } from '../../../lib/consumer-fetch';
import { useEffect, useRef, useState } from 'react';
import type { Locale } from '@bhava360/i18n';
import type { PanchangDTO } from '../../../../api/src/consumer/panchang';
import { liveDisplay } from './display';
import { PanchangView, type Profile } from './view';

type View = {
  state: 'loading' | 'empty' | 'error' | 'ready';
  data: PanchangDTO | null;
  profiles: Profile[];
  active: string | null;
  signedOut?: boolean;
};
const initial: View = { state: 'loading', data: null, profiles: [], active: null };

async function get<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await consumerFetch(path, { cache: 'no-store', signal });
  if (!response.ok) throw response.status;
  return response.json();
}

export function LivePanchang({ locale, keepLocale, date, pin }: {
  locale: Locale;
  keepLocale?: boolean;
  date?: string;
  pin?: string;
}) {
  const [view, setView] = useDailyView<View>(initial, 'panchang-2:' + (date ?? pin ?? ''), locale);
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
    request.current = controller;
    const { signal } = controller;
    async function load() {
      setView(previous => ({ ...previous, state: 'loading', data: null }));
      try {
        // Keep cached responses from the older Panchang shape out of the detail sheets.
        const query = new URLSearchParams({ shape: '2', lang: locale });
        if (date) query.set('date', date);
        if (pin) query.set('pin', pin);
        const path = 'panchang?' + query;
        // A concurrent profile switch can change the server session between requests.
        for (let attempt = 0; attempt < 2; attempt++) {
          const [session, rows] = await Promise.all([
            get<{ active_profile_id: string | null }>('session', signal),
            get<{ id: string; display_name: string }[]>('profiles', signal),
          ]);
          if (signal.aborted) return;
          const base = { active: session.active_profile_id, profiles: rows.map(row => ({ id: row.id, name: row.display_name })) };
          setView({ ...base, data: null, state: base.active ? 'loading' : 'empty' });
          if (!base.active) return;
          const data = await get<PanchangDTO>(path, signal);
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
  }, [revision, locale, date, pin]);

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
  return (
    <PanchangView
      locale={locale}
      keepLocale={keepLocale}
      display={view.data ? liveDisplay(view.data, locale) : null}
      profiles={view.profiles}
      active={view.active}
      select={select}
      state={view.state}
      signedOut={view.signedOut}
      retry={() => refresh(value => value + 1)}
      addProfile={() => window.location.assign((view.signedOut ? '/signin' : '/more/me/family') + '?lang=' + locale)}
    />
  );
}
