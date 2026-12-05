'use client';

import { consumerFetch } from '../../lib/consumer-fetch';
import { useEffect, useRef, useState } from 'react';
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

export function Planner({ locale }: { locale: Locale }) {
  const [view, setView] = useState(initial);
  const [revision, refresh] = useState(0);
  const [activity, setActivity] = useState<Activity>('plannerVehicle');
  const [datesRevision, refreshDates] = useState(0);
  const [dates, setDates] = useState<{
    planner: PlannerDTO; activity: Activity; revision: number;
    state: 'loading' | 'ready' | 'error'; picks: PlannerPick[];
  }>();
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
    const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(15_000)]);

    async function get(path: string) {
      const res = await consumerFetch(path, {
        cache: 'no-store',
        signal,
      });
      if (!res.ok) throw res.status;
      return res.json();
    }

    async function load() {
      setView((v) => ({ ...v, state: 'loading', data: null }));
      try {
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
        if (data.profileId !== base.active) {
          fail(503);
          return;
        }
        setView({ ...base, data, state: data.feed ? 'ready' : 'empty' });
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
    const controller = new AbortController();
    const signal = controller.signal;
    const key = { planner, activity, revision: datesRevision };
    async function loadDates(data: PlannerDTO) {
      let from = data.localDate;
      const picks: PlannerPick[] = [];
      setDates({ ...key, state: 'loading', picks });
      try {
        // Start with the closest dates and stop once the design's three cards are filled.
        for (let batch = 0; batch < 11; batch++) {
          const path = 'planner-dates?' + new URLSearchParams({ activity, from });
          const res = await consumerFetch(path, { signal });
          if (!res.ok) throw res.status;
          const result: PlannerDatesDTO = await res.json();
          if (signal.aborted) return;
          if (result.profileId !== data.profileId || result.localDate !== data.localDate) throw 503;
          picks.push(...result.picks.slice(0, 3 - picks.length));
          const done = !result.next || picks.length === 3;
          setDates({ ...key, state: done ? 'ready' : 'loading', picks: [...picks] });
          if (done) return;
          if (!result.next || result.next <= from) throw 503;
          from = result.next;
        }
        throw 503;
      } catch (error) {
        if (!signal.aborted) setDates({ ...key, state: 'error', picks: [...picks] });
      }
    }
    void loadDates(planner);
    return () => controller.abort();
  }, [view.data, activity, datesRevision]);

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
  return (
    <PlannerView
      activity={activity}
      changeActivity={setActivity}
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
              catalogue(locale),
              { [activity]: currentDates?.picks ?? [] },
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
