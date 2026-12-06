'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { consumerFetch } from '../lib/consumer-fetch';
import type { Locale } from '@bhava360/i18n';
import { rememberLocale } from './more/locale';

export function useLocaleSwitch(locale: Locale) {
  const router = useRouter();
  const [requested, setRequested] = useState<Locale>();
  const [changing, startTransition] = useTransition();
  const queue = useRef(Promise.resolve());
  const latest = useRef(0);

  function changeLocale(value: Locale) {
    if (value === requested || (!requested && value === locale)) return;
    setRequested(value);
    const id = ++latest.current;
    queue.current = queue.current.then(async () => {
      if (id !== latest.current) return;
      await consumerFetch('session', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locale: value }),
      }).catch(() => {});
      if (id !== latest.current) return;
      const destination = new URL(location.href);
      const hadOverride = destination.searchParams.has('lang');
      destination.searchParams.delete('lang');
      rememberLocale(value, { clearOverride: false });
      startTransition(() => {
        if (hadOverride) router.replace(destination.pathname + destination.search + destination.hash);
        else router.refresh();
        setRequested(undefined);
      });
    });
  }

  return { changeLocale, pendingLocale: requested, changing: Boolean(requested || changing) };
}
