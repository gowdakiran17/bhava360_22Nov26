'use client';

import { useDailyView } from '../../lib/use-daily-view';
import { consumerFetch } from '../../lib/consumer-fetch';
import { useEffect, useRef, useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import type { ChartDTO } from '../../../api/src/consumer/chart';
import { fill } from '../home/chrome';
import { Chart, type ChartView } from './chart';
import { chartBirth, presentChart } from './presentation';

type State = ChartView & { data: ChartDTO | null };
const initial: State = {
  state: 'loading',
  profiles: [],
  active: null,
  data: null,
};
const signedOut: State = { ...initial, state: 'empty', auth: 'signed-out' };

export function LiveChart({ locale }: { locale: Locale }) {
  const c = catalogue(locale);
  const [view, setView] = useDailyView<State>(initial, 'chart', locale);
  const [revision, refresh] = useState(0);
  const generation = useRef(0);
  const switching = useRef(false);
  const retry = () => refresh((n) => n + 1);

  useEffect(() => {
    if (switching.current) return;
    const id = ++generation.current;
    const abort = new AbortController();
    const latest = () => id === generation.current;
    async function get<T>(path: string): Promise<T> {
      const response = await consumerFetch(path, {
        cache: 'no-store',
        signal: abort.signal,
      });
      if (!response.ok) throw response.status;
      return response.json();
    }
    async function load() {
      setView((previous) => ({ ...previous, state: 'loading', data: null }));
      try {
        // A switch in another tab can happen between session and chart requests.
        // Re-read the session once before offering a manual retry.
        for (let attempt = 0; attempt < 2 && latest(); attempt++) {
          const session = await get<{ active_profile_id: string | null }>(
            'session',
          );
          const rows =
            await get<{ id: string; display_name: string }[]>('profiles');
          if (!latest()) return;
          const base = {
            auth: 'signed-in' as const,
            active: session.active_profile_id,
            profiles: rows.map((row) => ({
              id: row.id,
              name: row.display_name,
            })),
          };
          setView({
            ...base,
            data: null,
            state: base.active ? 'loading' : 'empty',
          });
          if (!base.active) return;
          const data = await get<ChartDTO>('chart');
          if (!latest()) return;
          if (data.profileId === base.active) {
            setView({ ...base, data, state: data.chart ? 'ready' : 'empty' });
            return;
          }
        }
        if (latest())
          setView((previous) => ({ ...previous, state: 'error', data: null }));
      } catch (error) {
        if (latest())
          setView((previous) =>
            error === 401
              ? signedOut
              : {
                  ...previous,
                  data: null,
                  state: error === 409 ? 'empty' : 'error',
                },
          );
      }
    }
    void load();
    return () => {
      ++generation.current;
      abort.abort();
    };
  }, [revision, locale]);

  async function select(id: string) {
    if (switching.current || id === view.active) return;
    const request = ++generation.current;
    switching.current = true;
    setView((previous) => ({
      ...previous,
      active: null,
      data: null,
      state: 'loading',
    }));
    try {
      const response = await consumerFetch(
        'profiles/' + encodeURIComponent(id) + '/switch',
        {
          method: 'POST',
          cache: 'no-store',
        },
      );
      if (!response.ok) throw response.status;
      if (request === generation.current) refresh((n) => n + 1);
    } catch (error) {
      if (request === generation.current)
        setView((previous) =>
          error === 401 ? signedOut : { ...previous, state: 'error' },
        );
    } finally {
      switching.current = false;
      // A locale change during the switch invalidates the preceding load.
      if (request !== generation.current) refresh((n) => n + 1);
    }
  }

  return (
    <Chart
      locale={locale}
      view={view}
      data={view.data && presentChart(locale, view.data)}
      birth={view.data?.birthDate ? chartBirth(c, view.data) : undefined}
      convention={
        view.data?.chart
          ? fill(c.chartLiveConvention, { city: view.data.city })
          : undefined
      }
      select={select}
      retry={retry}
      add={() =>
        window.location.assign(
          (view.auth === 'signed-in' ? '/more/me/family' : '/signin') +
            '?lang=' +
            locale,
        )
      }
    />
  );
}
