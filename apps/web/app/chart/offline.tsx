'use client';

import { useSyncExternalStore } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';

function subscribe(notify: () => void) {
  window.addEventListener('online', notify);
  window.addEventListener('offline', notify);
  return () => {
    window.removeEventListener('online', notify);
    window.removeEventListener('offline', notify);
  };
}

export function useChartOffline() {
  return useSyncExternalStore(subscribe, () => !navigator.onLine, () => false);
}

export function ChartOffline({ locale }: { locale: Locale }) {
  const c = catalogue(locale);
  return useChartOffline() ? <p className="chart-offline" role="status">{c.offlineBody}</p> : null;
}
