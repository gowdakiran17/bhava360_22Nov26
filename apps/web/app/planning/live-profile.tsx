'use client';

import { localizedDateTime } from '../../lib/time-range';
import { useDailyView } from '../../lib/use-daily-view';
import { consumerFetch } from '../../lib/consumer-fetch';
import { useEffect, useRef, useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { EmptyState, ProfileSwitcher, Skeleton } from '@bhava360/ui';
import { SignInCard, useSessionStatus } from '../signin/sign-in-card';
import { SessionCheckNotice } from '../signin/session-fallback';

type Profile = { id: string; name: string; timeZone: string; relation: string };
type ProfileRow = { id: string; display_name: string; iana_zone: string; relation: string };
type Feed = { profileId: string; feed: unknown };
type State<T> = {
  status: 'loading' | 'empty' | 'error' | 'ready' | 'signed-out';
  data: T | null;
  active: string | null;
  profiles: Profile[];
};

const initial: State<never> = { status: 'loading', data: null, active: null, profiles: [] };
async function get<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await consumerFetch(path, { cache: 'no-store', signal });
  if (!response.ok) throw response.status;
  return response.json();
}

export function usePlanningProfile<T extends Feed>(
  locale: Locale, path: (profile: Profile) => string | null, cacheId: string | null = null,
  loadFeed: (path: string, signal: AbortSignal) => Promise<T> = get<T>,
) {
  const [state, setState] = useDailyView<State<T>>(initial, cacheId, locale);
  const [revision, refresh] = useState(0);
  const request = useRef<AbortController | null>(null);
  const switching = useRef<AbortController | null>(null);
  const retry = () => refresh(value => value + 1);

  function failure(error: unknown) {
    setState(previous => error === 401
      ? { ...initial, profiles: [], status: 'signed-out' }
      : { ...previous, data: null, status: error === 409 ? 'empty' : 'error' });
  }

  useEffect(() => {
    if (switching.current) return;
    const controller = new AbortController();
    const signal = controller.signal;
    request.current = controller;

    async function load() {
      setState(previous => ({ ...previous, status: 'loading', data: null }));
      try {
        for (let attempt = 0; attempt < 2; attempt++) {
          const [session, rows] = await Promise.all([
            get<{ active_profile_id: string | null }>('session', signal),
            get<ProfileRow[]>('profiles', signal),
          ]);
          if (controller.signal.aborted) return;
          signal.throwIfAborted();
          const profiles = rows.map(({ id, display_name, iana_zone, relation }) =>
            ({ id, name: display_name, timeZone: iana_zone, relation }));
          const active = profiles.find(profile => profile.id === session.active_profile_id);
          const base = { active: active?.id ?? null, profiles };
          if (!active) {
            setState({ ...base, data: null, status: 'empty' });
            return;
          }
          const endpoint = path(active);
          if (!endpoint) {
            setState({ ...base, data: null, status: 'ready' });
            return;
          }
          setState({ ...base, data: null, status: 'loading' });
          const data = await loadFeed(endpoint, signal);
          if (controller.signal.aborted) return;
          signal.throwIfAborted();
          if (data.profileId !== active.id) continue;
          setState({ ...base, data, status: data.feed ? 'ready' : 'empty' });
          return;
        }
        failure(503);
      } catch (error) {
        if (!controller.signal.aborted) failure(error);
      }
    }
    void load();
    return () => controller.abort();
  }, [locale, path, revision, loadFeed]);

  useEffect(() => () => switching.current?.abort(), []);

  async function select(id: string) {
    if (switching.current || id === state.active) return;
    request.current?.abort();
    const controller = new AbortController();
    switching.current = controller;
    setState(previous => ({ ...previous, active: null, data: null, status: 'loading' }));
    try {
      const response = await consumerFetch('profiles/' + encodeURIComponent(id) + '/switch', {
        method: 'POST', cache: 'no-store', signal: controller.signal,
      });
      if (!response.ok) throw response.status;
      if (!controller.signal.aborted) retry();
    } catch (error) {
      if (!controller.signal.aborted) failure(error);
    } finally {
      switching.current = null;
    }
  }

  return { ...state, select, retry };
}

export type LiveProfile<T extends Feed> = ReturnType<typeof usePlanningProfile<T>>;

export function PlanningProfileSwitch({ locale, live, open, close }: {
  locale: Locale;
  live: LiveProfile<Feed>;
  open: boolean;
  close: () => void;
}) {
  return <ProfileSwitcher locale={locale} open={open} onClose={close}
    profiles={live.profiles} selected={live.active ?? ''} onSelect={live.select}
    onAdd={() => window.location.assign('/more/me/family?lang=' + locale)}
    addLabel={catalogue(locale).peopleAdd} />;
}

export function PlanningFeedState({ locale, live, inlineSessionError }: { locale: Locale; live: LiveProfile<Feed>; inlineSessionError?: boolean }) {
  const c = catalogue(locale);
  const sessionFailed = useSessionStatus() === 'failed';
  if (inlineSessionError && sessionFailed && (live.status === 'loading' || live.status === 'error')) {
    return <SessionCheckNotice locale={locale} title={c.homeLiveError} />;
  }
  if (live.status === 'signed-out') return <SignInCard locale={locale} />;
  if (live.status === 'loading') return <Skeleton label={c.planningLiveLoading} />;
  if (live.status === 'error') return <>
    <EmptyState title={c.homeLiveError} />
    <button type="button" onClick={live.retry}>{c.homeLiveRetry}</button>
  </>;
  if (live.status === 'empty' && !live.active) return <>
    <EmptyState title={c.dsEmpty} />
    <a href={'/more/me/family?lang=' + locale}>{c.peopleAdd}</a>
  </>;
  return null;
}

export function civilDate(locale: Locale, iso: string, options: Intl.DateTimeFormatOptions) {
  return localizedDateTime(locale, { ...options, timeZone: 'UTC' })(new Date(iso + 'T12:00:00Z'));
}
