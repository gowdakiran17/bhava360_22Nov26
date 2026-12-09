'use client';

import { useState, useSyncExternalStore, type ReactNode } from 'react';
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

  async function retry() {
    setRetrying(true);
    try {
      await consumerFetch('session', { refreshDevice: true });
    } catch {
      // The shared session status keeps the retry available.
    } finally {
      setRetrying(false);
    }
  }

  const view = search.get('view');
  const lang = search.get('lang');
  const language = lang === 'en' || lang === 'kn' || lang === 'hi' ? lang : locale;
  if (!gated.test(path ?? '') || path === '/more/learn' ||
      (path === '/more/me' && (view === 'privacy' || view === 'deleted'))) return children;
  if (status !== 'failed' && status !== 'ended') return children;
  return <main className="phone-shell" lang={language}>
    <div className="shell-content">
      <SignInCard locale={language} retry={status === 'failed' ? retry : undefined} retrying={retrying} />
    </div>
  </main>;
}
