'use client';

import { Fragment, useState, useSyncExternalStore, type ReactNode } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import type { Locale } from '@bhava360/i18n';
import { consumerFetch, readSessionStatus, subscribeSessionStatus } from '../../lib/consumer-fetch';
import { SignInCard } from './sign-in-card';

const gated = /^(?:\/$|\/(?:ask|chart|more|notifications|panchang|planning|practices)(?:\/|$))/;

export function SessionFallback({ locale, children }: { locale: Locale; children: ReactNode }) {
  const path = usePathname();
  const search = useSearchParams();
  const status = useSyncExternalStore(subscribeSessionStatus, readSessionStatus, () => 'unknown');
  const [retrying, setRetrying] = useState(false);
  const [revision, refresh] = useState(0);

  async function retry() {
    setRetrying(true);
    try {
      const response = await consumerFetch('session', { refreshDevice: true });
      if (response.ok || response.status === 401) refresh(value => value + 1);
    } catch {
      // The shared session status keeps the retry available.
    } finally {
      setRetrying(false);
    }
  }

  const view = search.get('view');
  const lang = search.get('lang');
  const language = lang === 'en' || lang === 'kn' || lang === 'hi' ? lang : locale;
  const protectedScreen = gated.test(path ?? '') && path !== '/more/learn' &&
    !(path === '/more/me' && (view === 'privacy' || view === 'deleted'));
  if (protectedScreen && status === 'ended') return <main className="phone-shell" lang={language}>
    <div className="shell-content"><SignInCard locale={language} /></div>
  </main>;
  return <>
    {protectedScreen && status === 'failed' && <aside className="session-fallback" lang={language}>
      <SignInCard locale={language} retry={retry} retrying={retrying} />
    </aside>}
    <Fragment key={revision}>{children}</Fragment>
  </>;
}
