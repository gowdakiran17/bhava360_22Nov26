'use client';

import { consumerFetch } from '../../lib/consumer-fetch';
import { useDailyView } from '../../lib/use-daily-view';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { Locale } from '@bhava360/i18n';
import { ConsumerError, consumer } from '../signin/consumer';
import { rememberLocale } from './locale';

export type AccountProfile = {
  id: string;
  display_name: string;
  relation: string;
  local_date?: string;
  local_time?: string;
  time_precision: 'known' | 'approximate' | 'unknown';
};
type Session = { locale: Locale; active_profile_id: string | null };
export type AccountStatus = 'loading' | 'ready' | 'empty' | 'error' | 'signed-out';

type AccountView = {
  status: AccountStatus;
  locale: Locale;
  profiles: AccountProfile[];
  active: string | null;
  city?: string;
};

function initial(locale: Locale, status: AccountStatus = 'loading'): AccountView {
  return { status, locale, active: null, profiles: [] };
}

export function useAccount(locale: Locale, withBirthCity = false) {
  const initialView = useMemo(() => initial(locale), [locale]);
  const [view, setView] = useDailyView(initialView, withBirthCity ? 'me' : null, locale);
  const request = useRef<AbortController | null>(null);
  const mutation = useRef(false);

  const load = useCallback(async (signal: AbortSignal, fallback: Locale) => {
    const timed = AbortSignal.any([signal, AbortSignal.timeout(30_000)]);
    try {
      // A parallel switch can change the session between the account and Home reads.
      for (let attempt = 0; attempt < 2; attempt++) {
        const session = await consumer<Session>(fallback, 'session', { signal: timed });
        const profiles = await consumer<AccountProfile[]>(session.locale, 'profiles', { signal: timed });
        if (signal.aborted) return;
        const active = profiles.find(({ id }) => id === session.active_profile_id)?.id ?? null;
        const account = { locale: session.locale, profiles, active };
        if (!active || !withBirthCity) {
          setView({ ...account, status: active ? 'ready' : 'empty' });
          return;
        }
        try {
          // Home's city is the localized birthplace. Its reading is for a different
          // screen, so only use the profile identity and city from this response.
          const data = await consumer<{ profileId: string; city: string }>(
            session.locale, 'home?period=today', { signal: timed },
          );
          if (signal.aborted) return;
          if (data.profileId === active) {
            setView({ ...account, status: 'ready', city: data.city });
            return;
          }
          if (attempt === 1) setView({ ...account, status: 'empty' });
        } catch (error) {
          if (signal.aborted) return;
          if (error instanceof ConsumerError && error.status === 401) throw error;
          if (error instanceof ConsumerError && error.status === 409 && attempt === 0) continue;
          setView({
            ...account,
            status: error instanceof ConsumerError && error.status === 409 ? 'empty' : 'error',
          });
          return;
        }
      }
    } catch (error) {
      if (!signal.aborted) {
        const status = error instanceof ConsumerError ? error.status : undefined;
        setView(initial(fallback, status === 401 ? 'signed-out' : status === 409 ? 'empty' : 'error'));
      }
    }
  }, [withBirthCity, setView]);

  const refresh = useCallback(() => {
    if (mutation.current) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setView((previous) => ({ ...previous, status: 'loading', active: null, city: undefined }));
    void load(controller.signal, locale);
  }, [load, locale, setView]);

  useEffect(() => {
    refresh();
    return () => request.current?.abort();
  }, [refresh]);

  useEffect(() => {
    document.documentElement.lang = view.locale;
  }, [view.locale]);

  async function mutate(
    operation: (signal: AbortSignal) => Promise<void>,
    fallback = view.locale,
  ) {
    if (mutation.current) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    mutation.current = true;
    setView((previous) => ({ ...previous, status: 'loading', active: null, city: undefined }));
    try {
      await operation(controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) {
        setView(initial(fallback, error instanceof ConsumerError && error.status === 401
          ? 'signed-out' : 'error'));
      }
    } finally {
      mutation.current = false;
    }
  }

  function select(id: string) {
    if (id === view.active || !view.profiles.some((profile) => profile.id === id)) return;
    return mutate(async (signal) => {
      await consumer(view.locale, 'profiles/' + encodeURIComponent(id) + '/switch', { body: {}, signal });
      if (!signal.aborted) await load(signal, view.locale);
    });
  }

  function changeLocale(value: Locale) {
    return mutate(async (signal) => {
      const response = await consumerFetch('session', {
        method: 'PATCH',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locale: value }),
        signal,
      });
      if (signal.aborted) return;
      if (!response.ok && response.status !== 401) throw new ConsumerError(response.status);
      // Keep the existing device preference for visitors without a session.
      rememberLocale(value);
      if (response.status === 401) setView(initial(value, 'signed-out'));
      else await load(signal, value);
    }, value);
  }

  function signOut() {
    return mutate(async (signal) => {
      await consumer(view.locale, 'logout', { body: {}, signal });
      if (!signal.aborted) setView(initial(view.locale, 'signed-out'));
    });
  }

  return { ...view, refresh, select, changeLocale, signOut };
}
