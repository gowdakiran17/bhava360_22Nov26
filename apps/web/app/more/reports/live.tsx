'use client';

import { useDailyView } from '../../../lib/use-daily-view';
import { consumerFetch } from '../../../lib/consumer-fetch';
import { useEffect, useRef, useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { EmptyState, Skeleton } from '@bhava360/ui';
import type { ReportsHubDTO, YearAheadDTO } from '../../../../api/src/consumer/reports';
import { SignInCard } from '../../signin/sign-in-card';
import { hubDisplay, yearDisplay } from './display';
import { Reports } from './reports';

type View = {
  state: 'loading' | 'empty' | 'error' | 'ready';
  data: ReportsHubDTO | YearAheadDTO | null;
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

export function LiveReports({ locale, year = false, date }: { locale: Locale; year?: boolean; date?: string }) {
  const [view, setView] = useDailyView<View>(initial, 'reports:' + year + ':' + (date ?? ''), locale);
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
        const query = new URLSearchParams({ lang: locale });
        if (year) query.set('year', '2027');
        if (date) query.set('date', date);
        const path = (year ? 'year-ahead' : 'reports') + '?' + query;
        // Retry when the active profile changes between the session and report reads.
        for (let attempt = 0; attempt < 2; attempt++) {
          const session = await get<{ active_profile_id: string | null }>('session', signal);
          const rows = await get<{ id: string; display_name: string }[]>('profiles', signal);
          if (signal.aborted) return;
          const base = {
            active: session.active_profile_id,
            profiles: rows.map(row => ({ id: row.id, name: row.display_name })),
          };
          setView({ ...base, data: null, state: base.active ? 'loading' : 'empty' });
          if (!base.active) return;
          const data = await get<ReportsHubDTO | YearAheadDTO>(path, signal);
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
  }, [revision, locale, year, date]);

  useEffect(() => () => switching.current?.abort(), []);

  async function select(id: string) {
    if (switching.current || id === view.active) return;
    request.current?.abort();
    const controller = new AbortController();
    switching.current = controller;
    setView(previous => ({ ...previous, active: null, data: null, state: 'loading' }));
    try {
      const result = await consumerFetch('profiles/' + encodeURIComponent(id) + '/switch', {
        method: 'POST', cache: 'no-store', signal: controller.signal,
      });
      if (!result.ok) throw result.status;
      if (!controller.signal.aborted) refresh(value => value + 1);
    } catch (error) {
      if (!controller.signal.aborted) failure(error);
    } finally {
      switching.current = null;
    }
  }

  const c = catalogue(locale);
  const name = view.profiles.find(profile => profile.id === view.active)?.name ?? '';
  const data = view.data;
  const addPath = (view.signedOut ? '/signin' : '/more/me/family') + '?lang=' + locale;
  const status = view.signedOut ? <SignInCard locale={locale} /> : view.state === 'loading'
    ? <Skeleton label={year ? c.reportsYear : c.reportsReports} />
    : view.state === 'error'
      ? <EmptyState title={c.homeLiveError}>
          <button type="button" className="reports-control" onClick={() => refresh(value => value + 1)}>
            {c.homeLiveRetry}
          </button>
        </EmptyState>
      : view.state === 'empty'
        ? <EmptyState title={c.dsEmpty}>
            {!data && <a className="reports-control" href={addPath}>{c.addProfile}</a>}
          </EmptyState>
        : undefined;

  const profiles = {
    list: view.profiles, active: view.active, onSelect: select,
    onAdd: () => window.location.assign(addPath),
  };
  const props = { locale, status, hideContent: !view.signedOut && Boolean(status), city: data?.city, profiles };
  return year
    ? <Reports {...props} year={yearDisplay(c, locale, name, data && 'year' in data ? data : null)} />
    : <Reports {...props} hub={hubDisplay(c, locale, name, data && !('year' in data) ? data : null)} />;
}
