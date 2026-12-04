'use client';

import { useEffect, useRef, useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import type { PlannerDTO } from '../../../api/src/consumer/planner';
import { livePlanner } from './data';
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

    async function get(path: string) {
      const res = await fetch('/consumer/' + path, {
        cache: 'no-store',
        signal: abort.signal,
      });
      if (!res.ok) throw res.status;
      return res.json();
    }

    async function load() {
      setView((v) => ({ ...v, state: 'loading', data: null }));
      try {
        const session: { active_profile_id: string | null } =
          await get('session');
        const rows: { id: string; display_name: string }[] =
          await get('profiles');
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
          refresh((v) => v + 1);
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

  async function select(id: string) {
    if (pending.current || id === view.active) return;
    ++current.current;
    pending.current = true;
    setView((v) => ({ ...v, active: null, data: null, state: 'loading' }));
    try {
      const response = await fetch(
        '/consumer/profiles/' + encodeURIComponent(id) + '/switch',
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

  return (
    <PlannerView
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
