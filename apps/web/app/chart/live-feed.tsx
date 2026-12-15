'use client';

import { isBackNavigation, savedConsumer } from '../../lib/consumer-device';
import { useDailyView } from '../../lib/use-daily-view';
import { consumerFetch } from '../../lib/consumer-fetch';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { ProfileSwitcher, Skeleton } from '@bhava360/ui';
import { useChartOffline } from './offline';
import { SignInCard, useSessionStatus } from '../signin/sign-in-card';
import { SessionCheckNotice } from '../signin/session-fallback';

type Profile = { id: string; name: string };
type Feed = { profileId: string } & ({ feed: unknown } | { chart: unknown });
type State<T> = {
  status: 'loading' | 'empty' | 'error' | 'ready';
  data: T | null;
  profiles: Profile[];
  active: string | null;
  signedOut?: boolean;
};
const initial: State<never> = { status: 'loading', data: null, profiles: [], active: null };

async function get<T>(path: string, signal: AbortSignal, locale?: Locale, refreshDevice = false): Promise<T> {
  const response = await consumerFetch(path, { cache: 'no-store', signal, refreshDevice }, locale);
  if (!response.ok) throw response.status;
  return response.json();
}

export function useChartFeed<T extends Feed, Display = T>(
  path: string | null,
  locale: Locale,
  project?: (data: T, locale: Locale) => Display,
  live = false,
) {
  const [view, setView] = useDailyView<State<Display>>(initial, path, locale);
  const [revision, refresh] = useState(0);
  const request = useRef<AbortController>(null);
  const switching = useRef<AbortController>(null);
  const retry = () => refresh(value => value + 1);

  function failure(error: unknown) {
    setView(previous => {
      if (error === 401) return { ...initial, profiles: [], status: 'empty', signedOut: true };
      return { ...previous, data: null, status: error === 409 ? 'empty' : 'error' };
    });
  }

  useEffect(() => {
    if (!path || switching.current || (!live && savedConsumer('view:' + path, locale, isBackNavigation()))) return;
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    async function load(endpoint: string) {
      setView(previous => ({ ...previous, data: null, status: 'loading' }));
      try {
        for (let attempt = 0; attempt < 2; attempt++) {
          const session = await get<{ active_profile_id: string | null }>('session', signal);
          const rows = await get<{ id: string; display_name: string }[]>('profiles', signal);
          if (signal.aborted) return;
          const profiles = rows.map(row => ({ id: row.id, name: row.display_name }));
          const active = profiles.some(row => row.id === session.active_profile_id)
            ? session.active_profile_id : null;
          setView({ active, profiles, data: null, status: active ? 'loading' : 'empty' });
          if (!active) return;
          const data = await get<T>(endpoint, signal, locale, live);
          if (signal.aborted) return;
          if (data.profileId !== active) continue;
          setView({
            active, profiles, data: project ? project(data, locale) : data as unknown as Display,
            status: ('feed' in data ? data.feed : data.chart) ? 'ready' : 'empty',
          });
          return;
        }
        failure(409);
      } catch (error) {
        if (!signal.aborted) failure(error);
      }
    }
    void load(path);
    return () => controller.abort();
  }, [path, locale, revision, project, live]);

  useEffect(() => () => switching.current?.abort(), []);

  async function select(id: string) {
    if (switching.current || id === view.active) return;
    request.current?.abort();
    const controller = new AbortController();
    switching.current = controller;
    setView(previous => ({ ...previous, active: null, data: null, status: 'loading' }));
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
  return { ...view, retry, select };
}

export function ChartProfile({ className, locale, active, profiles, select, caption, signedOut }: {
  className: string; locale: Locale; active: string | null; profiles: Profile[];
  select: (id: string) => void; caption?: ReactNode; signedOut?: boolean;
}) {
  const c = catalogue(locale);
  const [open, setOpen] = useState(false);
  const offline = useChartOffline();
  const name = profiles.find(p => p.id === active)?.name;
  return <>
    <p className={className}>{caption ?? (signedOut ? c.appName :
      <button type="button" aria-label={name ? name + ' · ' + c.dsSwitch : c.dsSwitch} aria-haspopup="dialog" disabled={offline}
        style={{ border: 0, padding: 0, background: 'none', font: 'inherit', letterSpacing: 'inherit', textTransform: 'none' }}
        onClick={() => setOpen(true)}>{name ?? c.dsSwitch}</button>)}</p>
    {!caption && <ProfileSwitcher locale={locale} open={open} onClose={() => setOpen(false)}
      profiles={profiles} selected={active ?? ''} onSelect={select}
      onAdd={() => window.location.assign('/more/me/family?lang=' + locale)} addLabel={c.peopleAdd} />}
  </>;
}

export function ChartFeedStatus({ locale, title, status, signedOut, retry, emptyLabel }: {
  locale: Locale; title: string; status: State<Feed>['status']; signedOut?: boolean; retry: () => void; emptyLabel?: string;
}) {
  const c = catalogue(locale);
  const sessionFailed = useSessionStatus() === 'failed';
  if (sessionFailed && (status === 'loading' || status === 'error')) {
    return <SessionCheckNotice locale={locale} title={c.homeLiveError} />;
  }
  if (signedOut) return <SignInCard locale={locale} />;
  if (status === 'loading') return <Skeleton locale={locale} label={title} retry={retry} />;
  if (status === 'error') return <>
    <div className="empty-state"><p>{c.homeLiveError}</p></div>
    <button type="button" className="button" onClick={retry}>{c.homeLiveRetry}</button>
  </>;
  return <div className="empty-state"><p>{emptyLabel ?? c.dsEmpty}</p></div>;
}
