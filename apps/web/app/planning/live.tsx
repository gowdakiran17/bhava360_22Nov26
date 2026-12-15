'use client';

import { deviceKey, saveConsumer, savedConsumer } from '../../lib/consumer-device';
import { useDailyView } from '../../lib/use-daily-view';
import { consumerFetch } from '../../lib/consumer-fetch';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import type { PlannerDTO, PlannerDatesDTO, PlannerPick } from '../../../api/src/consumer/planner';
import { livePlanner, type Activity } from './data';
import { PlannerView } from './planner';

type Profile = { id: string; name: string };
interface View {
  state: 'loading' | 'empty' | 'error' | 'ready';
  data: PlannerDTO | null;
  profiles: Profile[];
  active: string | null;
  auth?: 'signed-in' | 'signed-out';
}
const initial: View = {
  state: 'loading',
  data: null,
  profiles: [],
  active: null,
};

export function Planner({ locale, initialDate, initialWeek, showLaunchers }: { locale: Locale; initialDate?: string; initialWeek?: boolean; showLaunchers?: boolean }) {
  const [view, setView] = useDailyView(initial, 'planner', locale, { showErrorsAfterEmpty: true });
  const [revision, refresh] = useState(0);
  const [activity, setActivity] = useState<Activity>('plannerVehicle');
  const [datesRevision, refreshDates] = useState(0);
  const [dates, setDates] = useState<{
    planner: PlannerDTO; activity: Activity; revision: number;
    state: 'loading' | 'ready' | 'error'; picks: PlannerPick[]; care?: string[];
  }>();
  const picksCacheKey = 'planner-activity-v3?activity=' + activity;
  useLayoutEffect(() => {
    if (!view.data?.feed || activity === 'plannerHealth') return;
    const picks = savedConsumer<{ picks: PlannerPick[]; care: string[] }>(picksCacheKey, locale, true);
    if (picks) setDates({ planner: view.data, activity, revision: datesRevision, state: 'ready', ...picks });
  }, [activity, datesRevision, locale, picksCacheKey, view.data]);
  const current = useRef(0);
  const pending = useRef(false);

  function fail(error: unknown) {
    setView((v) =>
      error === 401
        ? { ...initial, state: 'empty', auth: 'signed-out' }
        : { ...v, data: null, state: error === 409 ? 'empty' : 'error' },
    );
  }

  useEffect(() => {
    if (pending.current) return;
    const id = ++current.current;
    const abort = new AbortController();
    const signal = abort.signal;

    async function get(path: string) {
      const res = await consumerFetch(path, {
        cache: 'no-store',
        refreshDevice: path === 'planner' && revision > 0,
        signal,
      });
      if (!res.ok) throw res.status;
      return res.json();
    }

    async function load() {
      setView((v) => ({ ...v, state: 'loading', data: null }));
      try {
        for (let attempt = 0; attempt < 2; attempt++) {
          const [session, rows]: [
            { active_profile_id: string | null },
            { id: string; display_name: string }[],
          ] = await Promise.all([get('session'), get('profiles')]);
          if (id !== current.current) return;
          const base = {
            auth: 'signed-in' as const,
            profiles: rows.map((r) => ({ id: r.id, name: r.display_name })),
            active: session.active_profile_id,
          };
          setView({
            ...base,
            data: null,
            state: base.active ? 'loading' : 'empty',
          });
          if (!base.active) return;
          const data: PlannerDTO = await get('planner');
          if (id !== current.current) return;
          if (data.profileId !== base.active) continue;
          setView({ ...base, data, state: data.feed ? 'ready' : 'empty' });
          return;
        }
        if (id === current.current) fail(503);
      } catch (error) {
        if (id === current.current) fail(error);
      }
    }

    void load();
    return () => {
      ++current.current;
      abort.abort();
    };
  }, [revision, locale]);

  useEffect(() => {
    const planner = view.data;
    if (!planner?.feed || activity === 'plannerHealth') return;
    const keyDate = deviceKey(picksCacheKey, locale);
    if (keyDate && planner.localDate !== keyDate.date) return;
    const controller = new AbortController();
    const signal = controller.signal;
    const key = { planner, activity, revision: datesRevision };
    async function loadDates(data: PlannerDTO) {
      let from = data.localDate;
      const cached = savedConsumer<{ picks: PlannerPick[]; care: string[] }>(picksCacheKey, locale);
      if (cached && (datesRevision === 0 || cached.picks.length)) {
        setDates({ ...key, state: 'ready', ...cached });
        return;
      }
      const previous = savedConsumer<{ picks: PlannerPick[]; care: string[] }>(picksCacheKey, locale, true);
      const picks: PlannerPick[] = [];
      const care: string[] = [];
      if (!previous) setDates({ ...key, state: 'loading', picks });
      try {
        // Start with the closest dates and stop once the design's three cards are filled.
        for (let batch = 0; batch < 11; batch++) {
          const path = 'planner-dates?' + new URLSearchParams({ activity, from, v: '3' });
          const res = await consumerFetch(path, { signal, refreshDevice: datesRevision > 0 }, locale);
          if (!res.ok) throw res.status;
          const result: PlannerDatesDTO = await res.json();
          if (signal.aborted) return;
          if (result.profileId !== data.profileId || result.localDate !== data.localDate) throw 503;
          picks.push(...result.picks.slice(0, 3 - picks.length));
          care.push(...(result.care ?? []).slice(0, 5 - care.length));
          const done = !result.next || (picks.length === 3 && care.length === 5);
          if (!previous || done) setDates({ ...key, state: done ? 'ready' : 'loading', picks: [...picks], care: [...care] });
          if (done) {
            const cacheKey = deviceKey(picksCacheKey, locale);
            if (cacheKey?.profile === data.profileId && cacheKey.date === data.localDate)
              saveConsumer(cacheKey, { picks, care });
            return;
          }
          if (!result.next || result.next <= from) throw 503;
          from = result.next;
        }
        throw 503;
      } catch (error) {
        if (!signal.aborted && !previous) setDates({ ...key, state: 'error', picks: [...picks], care: [...care] });
      }
    }
    void loadDates(planner);
    return () => controller.abort();
  }, [view.data, activity, datesRevision, locale, picksCacheKey]);

  async function select(id: string) {
    if (pending.current || id === view.active) return;
    ++current.current;
    pending.current = true;
    setActivity('plannerVehicle');
    setView((v) => ({ ...v, active: null, data: null, state: 'loading' }));
    try {
      const response = await consumerFetch(
        'profiles/' + encodeURIComponent(id) + '/switch',
        {
          method: 'POST',
          cache: 'no-store',
        },
      );
      if (!response.ok) throw response.status;
    } catch (error) {
      fail(error);
      return;
    } finally {
      pending.current = false;
    }
    refresh((v) => v + 1);
  }

  const currentDates = dates?.planner === view.data && dates?.activity === activity &&
    dates?.revision === datesRevision ? dates : undefined;
  const c = catalogue(locale);
  const picks = { [activity]: currentDates?.picks ?? [] };
  return (
    <PlannerView showLaunchers={showLaunchers} initialDate={initialDate} initialWeek={initialWeek}
      activity={activity}
      changeActivity={setActivity}
      key={view.active ?? ''}
      loadCalendar={async (query, signal) => {
        const response = await consumerFetch('planner?' + new URLSearchParams(query), { signal }, locale);
        if (!response.ok) throw response.status;
        const data: PlannerDTO = await response.json();
        if (!data.feed || data.profileId !== view.active ||
          (query.day && data.localDate !== query.day) ||
          (query.month && !data.localDate.startsWith(query.month + '-'))) throw 409;
        return livePlanner({ ...data, feed: data.feed }, locale, c);
      }}
      datesState={activity === 'plannerHealth' ? 'ready' : currentDates?.state ?? 'loading'}
      retryDates={() => refreshDates(v => v + 1)}
      locale={locale}
      active={view.active}
      profile={view.profiles.find((p) => p.id === view.active)?.name}
      profiles={view.profiles}
      data={
        view.data?.feed
          ? livePlanner(
              { ...view.data, feed: view.data.feed },
              locale,
              c,
              picks,
              activity === 'plannerHealth' ? [] : currentDates?.care ?? [],
            )
          : null
      }
      state={view.state}
      auth={view.auth}
      select={select}
      retry={() => refresh((v) => v + 1)}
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
