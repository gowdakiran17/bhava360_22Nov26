'use client';

import { useDailyView } from '../../../lib/use-daily-view';
import { consumerStorageKey, deviceSession, invalidateDevice } from '../../../lib/consumer-device';
import { consumerFetch } from '../../../lib/consumer-fetch';
import { useEffect, useLayoutEffect, useRef, useState, type SetStateAction } from 'react';
import { deviceKey, saveConsumer, savedConsumer } from '../../../lib/consumer-device';
import type { Locale } from '@bhava360/i18n';
import type { BrandsDTO } from '../../../../api/src/consumer/brands';
import { isBrandCategory } from '../../../../api/src/consumer/brand-categories';
import { Brands } from './brands';
import { liveDisplay, type Screen } from './display';

const categoryIsCar = (screen: Screen) => screen !== 'hub' && (screen === 'cars' || !isBrandCategory(screen));

type Profile = { id: string; name: string };
type View = {
  state: 'loading' | 'empty' | 'error' | 'ready';
  data: BrandsDTO | null;
  profiles: Profile[];
  active: string | null;
  signedOut?: boolean;
};
const initial: View = { state: 'loading', data: null, profiles: [], active: null };

async function get<T>(path: string, signal: AbortSignal, refreshDevice = false): Promise<T> {
  const response = await consumerFetch(path, { cache: 'no-store', signal, refreshDevice });
  if (!response.ok) throw response.status;
  return response.json();
}

export function LiveBrands({ locale, screen, brandName, mobileDetail = false, explicitLocale, date }: {
  locale: Locale;
  screen: Screen;
  brandName?: string;
  mobileDetail?: boolean;
  explicitLocale?: boolean;
  date?: string;
}) {
  const isCar = !mobileDetail && categoryIsCar(screen);
  const [otherView, setOtherView] = useDailyView<View>(initial,
    isCar ? null : 'brands:' + screen + ':' + (date ?? ''), locale);
  const [carView, setCarView] = useState(initial);
  const view = isCar ? carView : otherView;
  const setView = (next: SetStateAction<View>) => (isCar ? setCarView : setOtherView)(next);
  const carCacheKey = (profileId: string) => `view:car-brands-v3:${profileId}:${screen}`;
  useLayoutEffect(() => {
    const active = isCar && deviceSession()?.active_profile_id;
    const cached = active && savedConsumer<View>(carCacheKey(active), locale, true);
    setCarView(cached && cached.active === active ? cached : initial);
  }, [isCar, screen, locale]);
  const [revision, refresh] = useState(0);
  const request = useRef<AbortController | null>(null);
  const switching = useRef<AbortController | null>(null);
  const category = isBrandCategory(screen) ? screen : screen === 'hub' || mobileDetail ? 'mobiles' : 'cars';
  const detail = brandName ? screen : null;
  const retry = () => refresh(value => value + 1);

  function failure(error: unknown) {
    setView(previous => error === 401
      ? { ...initial, state: 'empty', signedOut: true }
      : { ...previous, data: isCar && error !== 409 ? previous.data : null, state: error === 409 ? 'empty' : 'error' });
  }

  useEffect(() => {
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    async function load() {
      setView(previous => previous.data && isCar ? previous : { ...previous, state: 'loading', data: null });
      try {
        const params = new URLSearchParams({ category, lang: locale });
        if (date) params.set('date', date);
        if (detail) params.set('brand', detail);
        // The active profile can change between the session and Brands requests.
        for (let attempt = 0; attempt < 2; attempt++) {
          const session = await get<{ active_profile_id: string | null }>('session', signal, isCar);
          if (screen === 'hub') {
            if (!signal.aborted) setView({ ...initial, state: 'ready', active: session.active_profile_id });
            return;
          }
          const rows = await get<{ id: string; display_name: string }[]>('profiles', signal);
          if (signal.aborted) return;
          const base = {
            active: session.active_profile_id,
            profiles: rows.map(row => ({ id: row.id, name: row.display_name })),
          };
          setView(previous => isCar && base.active && previous.active === base.active && previous.data
            ? { ...previous, ...base } : { ...base, data: null, state: base.active ? 'loading' : 'empty' });
          if (!base.active) return;
          // The saved view can render immediately, but only the network response has the birth instant.
          const data = await get<BrandsDTO>('brands?' + params, signal, true);
          if (signal.aborted) return;
          if (data.profileId !== base.active) continue;
          const next: View = { ...base, data, state: data.feed ? 'ready' : 'empty' };
          if (isCar) {
            const key = deviceKey(carCacheKey(base.active), locale);
            if (key) saveConsumer(key, next);
          }
          setView(next);
          return;
        }
        failure(409);
      } catch (error) {
        if (!signal.aborted) failure(error);
      }
    }
    if (!switching.current) void load();
    return () => controller.abort();
  }, [category, date, detail, isCar, locale, revision, screen]);

  useEffect(() => {
    if (!isCar) return;
    const onShow = (event: PageTransitionEvent) => { if (event.persisted) retry(); };
    const onVisibility = () => { if (document.visibilityState === 'visible') retry(); };
    window.addEventListener('pageshow', onShow);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pageshow', onShow);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isCar]);

  useEffect(() => () => switching.current?.abort(), []);

  useEffect(() => {
    function sync(event: StorageEvent) {
      if ((event.key === consumerStorageKey || event.key === null) && deviceSession()?.active_profile_id !== view.active) {
        request.current?.abort();
        refresh(value => value + 1);
      }
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [view.active]);

  async function select(id: string) {
    if (switching.current || id === view.active) return;
    request.current?.abort();
    const controller = new AbortController();
    switching.current = controller;
    invalidateDevice();
    setView(previous => ({ ...previous, active: null, data: null, state: 'loading' }));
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

  const display = view.data?.category === category ? liveDisplay(view.data, locale) : null;
  return <Brands locale={locale} screen={screen} brandName={brandName} mobileDetail={mobileDetail} explicitLocale={explicitLocale}
    date={date} data={display} carV3={isCar ? display?.carV3 : undefined}
    state={view.state} signedOut={view.signedOut} profiles={view.profiles} active={view.active}
    select={select} retry={retry} />;
}
