'use client';

import { useCallback, useLayoutEffect, useState, type SetStateAction } from 'react';
import type { Locale } from '@bhava360/i18n';
import { consumerStorageKey, deviceEpoch, deviceKey, isBackNavigation, saveConsumer, savedConsumer } from './consumer-device';

type LoadState = {
  state?: string;
  status?: string;
  auth?: string;
  signedOut?: boolean;
};
type Snapshot<T> = { endpoint: string | null; locale: Locale; view: T; epoch: string; save: boolean };

export function useDailyView<T extends LoadState>(
  initial: T,
  id: string | null,
  locale: Locale,
  { showErrorsAfterEmpty = false } = {},
) {
  const endpoint = id === null ? null : 'view:' + id;
  const [snapshot, update] = useState<Snapshot<T>>();
  useLayoutEffect(() => {
    let lastEpoch = deviceEpoch();
    function restore() {
      lastEpoch = deviceEpoch();
      const fresh = endpoint && savedConsumer<T>(endpoint, locale);
      const previous = endpoint && savedConsumer<T>(endpoint, locale, true);
      const saved = fresh || (previous && (previous.state ?? previous.status) === 'ready' ? previous : undefined);
      update(saved ? { endpoint, locale, view: saved, epoch: lastEpoch, save: false } : undefined);
    }
    function validate() {
      if (deviceEpoch() !== lastEpoch) restore();
    }
    function storage(event: StorageEvent) {
      if (event.key === consumerStorageKey || event.key === null) validate();
    }
    restore();
    delete document.documentElement.dataset.consumerCached;
    // Back/forward cache and another tab can invalidate a snapshot without a fetch.
    window.addEventListener('storage', storage);
    window.addEventListener('pageshow', validate);
    return () => {
      window.removeEventListener('storage', storage);
      window.removeEventListener('pageshow', validate);
    };
  }, [endpoint, locale]);

  useLayoutEffect(() => {
    if (!snapshot?.save || !snapshot.endpoint || snapshot.epoch !== deviceEpoch() || isBackNavigation()) return;
    const key = deviceKey(snapshot.endpoint, snapshot.locale);
    if (key) saveConsumer(key, snapshot.view);
  }, [snapshot]);

  const setView = useCallback((setter: SetStateAction<T>) => {
    const epoch = deviceEpoch();
    update(previous => {
      const matching = previous?.endpoint === endpoint && previous.locale === locale;
      const current = matching ? previous.view : initial;
      const next = typeof setter === 'function' ? (setter as (value: T) => T)(current) : setter;
      const status = next.status ?? next.state;
      const signedOut = next.signedOut || next.auth === 'signed-out' || status === 'signed-out';
      const settled = status === 'ready' || status === 'empty';
      const currentStatus = current.status ?? current.state ?? '';
      const showError = showErrorsAfterEmpty && currentStatus === 'empty' && status === 'error';
      if (matching && previous.epoch === epoch && !signedOut && !settled &&
          !showError && ['ready', 'empty'].includes(currentStatus) && endpoint) {
        return previous;
      }
      return { endpoint, locale, view: next, epoch, save: settled && !signedOut };
    });
  }, [endpoint, initial, locale, showErrorsAfterEmpty]);

  return [
    snapshot?.endpoint === endpoint && snapshot.locale === locale ? snapshot.view : initial,
    setView,
  ] as const;
}
