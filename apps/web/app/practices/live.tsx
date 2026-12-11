'use client';

import { useEffect, useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Button, EmptyState, ProfileSwitcher, Skeleton } from '@bhava360/ui';
import type { HomeDTO } from '../../../api/src/consumer/home';
import { consumerFetch } from '../../lib/consumer-fetch';
import { useDailyView } from '../../lib/use-daily-view';
import { useOffline } from '../../lib/use-offline';
import { homeQuery, readHomeChoice } from '../home/choice';
import { SignInCard, useSessionStatus } from '../signin/sign-in-card';
import { SessionCheckNotice } from '../signin/session-fallback';
import { PracticesView, practiceRows } from './view';

type Profile = { id: string; display_name: string };
type View =
  | { status: 'loading' | 'error' | 'empty' | 'signed-out' }
  | { status: 'ready'; home: HomeDTO; profiles: Profile[] };
const initial: View = { status: 'loading' };

async function read<T>(path: string, signal: AbortSignal, method = 'GET'): Promise<T> {
  const res = await consumerFetch(path, { method, signal, cache: 'no-store' });
  if (!res.ok) throw res.status;
  return res.json();
}

export function Practices({ locale, date }: { locale: Locale; date?: string }) {
  const c = catalogue(locale);
  const [view, setView] = useDailyView(initial as View, 'practices:' + (date ?? ''), locale);
  const [revision, retry] = useState(0);
  const [open, setOpen] = useState(false);
  const [switchError, setSwitchError] = useState(false);
  const [switching, setSwitching] = useState(false);
  const offline = useOffline();
  const add = '/more/me/family?lang=' + locale;

  useEffect(() => {
    if (offline) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const session = await read<{ active_profile_id: string | null }>('session', signal);
        const id = session.active_profile_id;
        if (!id) {
          setView({ status: 'empty' });
          return;
        }
        const choice = readHomeChoice(localStorage, id) ?? { areas: ['family'], topics: [] };
        const [profiles, home] = await Promise.all([
          read<Profile[]>('profiles', signal),
          read<HomeDTO>(homeQuery(choice.areas.length ? choice : { areas: ['family'], topics: [] }) + '&view=practices&lang=' + locale + (date ? '&date=' + encodeURIComponent(date) : ''), signal),
        ]);
        if (signal.aborted) return;
        setView(home.profileId === id ? { status: 'ready', home, profiles } : { status: 'error' });
      } catch (error) {
        if (!signal.aborted) setView({ status: error === 401 ? 'signed-out' : error === 409 ? 'empty' : 'error' });
      }
    }
    void load();
    return () => controller.abort();
  }, [locale, date, setView, offline, revision]);

  async function select(id: string) {
    if (offline || switching || id === home?.profileId) return;
    setOpen(false);
    setSwitchError(false);
    setSwitching(true);
    try {
      await read('profiles/' + encodeURIComponent(id) + '/switch', new AbortController().signal, 'POST');
      retry(value => value + 1);
    } catch {
      setSwitchError(true);
    } finally {
      setSwitching(false);
    }
  }

  const home = view.status === 'ready' ? view.home : undefined;
  const active = view.status === 'ready' ? view.profiles.find(profile => profile.id === home?.profileId) : undefined;
  const sessionFailed = useSessionStatus() === 'failed';
  const unavailable = sessionFailed ? <SessionCheckNotice locale={locale} title={c.askLiveError} />
    : view.status === 'ready' && !switching ? undefined
    : view.status === 'signed-out' ? <SignInCard locale={locale} />
    : view.status === 'empty' ? <EmptyState title={c.dsEmpty}><a href={add}>{c.addProfile}</a></EmptyState>
    : offline ? <EmptyState title={c.offlineTitle}><p>{c.offlineBody}</p></EmptyState>
    : view.status === 'error' ? <EmptyState title={c.askLiveError}>
      <Button onClick={() => retry(value => value + 1)}>{c.homeLiveRetry}</Button>
    </EmptyState> : <Skeleton label={c.loadingContent} />;
  return <>
    <PracticesView key={home ? home.profileId + home.feed?.lifeArea?.day : undefined} locale={locale} weekday={home?.feed?.lifeArea?.weekdayIndex} rows={practiceRows(locale, home?.feed?.lifeArea?.practices ?? [])}
      offline={offline} unavailable={unavailable} notice={<>
        {active && <Button variant="ghost" disabled={offline || switching} onClick={() => setOpen(true)}>{active.display_name}</Button>}
        {offline && home && <p role="status">{c.offlineTitle}</p>}
        {switchError && <p role="alert">{c.askLiveError}</p>}
        {home?.timePrecision === 'unknown' && <a href={add}>{c.homeV13AddTime}</a>}
      </>} />
    {view.status === 'ready' && <ProfileSwitcher locale={locale} open={open} selected={view.home.profileId}
      profiles={view.profiles.map(row => ({ id: row.id, name: row.display_name }))}
      onSelect={select} onClose={() => setOpen(false)} onAdd={() => location.assign(add)} addLabel={c.peopleAdd} />}
  </>;
}
