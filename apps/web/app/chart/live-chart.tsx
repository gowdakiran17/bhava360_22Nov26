'use client';

import { useDailyView } from '../../lib/use-daily-view';
import { optionalDate } from '../../lib/optional-date';
import { consumerFetch } from '../../lib/consumer-fetch';
import { useEffect, useRef, useState } from 'react';
import { catalogue, chartToolsCatalogue, type Locale } from '@bhava360/i18n';
import type { ChartDTO } from '../../../api/src/consumer/chart';
import { Chart, type ChartView } from './chart';
import { chartDate } from './live-display';
import { chartBirth, presentChart } from './presentation';

type State = ChartView & { data: ChartDTO | null };
const initial: State = {
  state: 'loading',
  profiles: [],
  active: null,
  data: null,
};
const signedOut: State = { ...initial, state: 'empty', auth: 'signed-out' };

export function LiveChart({ locale, north = false }: { locale: Locale; north?: boolean }) {
  const c = catalogue(locale);
  const [view, setView] = useDailyView<State>(initial, 'chart', locale);
  const [revision, refresh] = useState(0);
  const [birthCaption, setBirthCaption] = useState<{ profile: string; locale: Locale; label: string }>();
  const activeData = view.data?.profileId === view.active ? view.data : null;
  const profile = activeData?.profileId;
  const needsBirthCaption = Boolean(profile && view.data?.chart && !view.data.birthDate);

  useEffect(() => {
    if (!profile || !needsBirthCaption) return;
    const signal = new AbortController();
    void consumerFetch('profiles/' + encodeURIComponent(profile), { signal: signal.signal })
      .then(async response => {
        if (!response.ok) return;
        const row: { birth_instant: string; iana_zone: string; time_precision: string } = await response.json();
        const date = optionalDate(row.birth_instant);
        if (!date) return;
        const timeZone = row.iana_zone;
        const birthDate = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
          day: 'numeric', month: locale === 'en' ? 'short' : 'long', year: 'numeric', timeZone,
        }).format(date);
        const birthTime = row.time_precision === 'unknown' ? null
          : new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : locale, {
            hour: 'numeric', minute: '2-digit', hour12: locale === 'en', timeZone,
          }).format(date);
        // A restored chart omits raw birth details. Keep the caption in this view only.
        if (!signal.signal.aborted) setBirthCaption({ profile, locale, label: chartBirth(c, { birthDate, birthTime }) });
      }).catch(() => {});
    return () => signal.abort();
  }, [c, locale, needsBirthCaption, profile]);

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
      }, locale);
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
          const data = await get<ChartDTO>('chart?lang=' + locale);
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

  const moon = activeData?.chart?.placements.find(planet => planet.key === 'Moon');
  const period = activeData?.chart?.periods.find(row => row.current);
  const periodLabel = activeData && period?.lord ? chartToolsCatalogue(locale).periodUntil
    .replace('{planet}', period.lord)
    .replace('{date}', chartDate(locale, activeData.timeZone, period.end, { month: 'short', year: 'numeric' })) : undefined;
  return (
    <Chart
      overview={{ north, moonSign: moon?.sign.name, moonStar: moon?.nakshatra, period: periodLabel }}
      locale={locale}
      view={view}
      data={activeData && presentChart(locale, activeData)}
      birth={activeData?.birthDate ? chartBirth(c, activeData)
        : profile && birthCaption?.profile === profile && birthCaption.locale === locale ? birthCaption.label : undefined}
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
