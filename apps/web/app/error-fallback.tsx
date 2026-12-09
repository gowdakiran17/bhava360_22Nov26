'use client';

import { useEffect, useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { resolvePageLocale } from '../lib/locale';
import '@bhava360/ui/tokens.css';
import './error-fallback.css';

export function useErrorLocale() {
  const [locale, setLocale] = useState<Locale>('en');
  useEffect(() => {
    const query = new URLSearchParams(window.location.search).get('lang');
    const preferred = document.cookie.match(/(?:^|;\s*)bhava-lang=([^;]*)/)?.[1];
    setLocale(resolvePageLocale(query, preferred, navigator.languages.join(',')));
  }, []);
  return locale;
}

export function ErrorFallback({ locale, reset }: { locale: Locale; reset: () => void }) {
  const c = catalogue(locale);
  return (
    <main className="screen-error" data-theme="light" lang={locale}>
      <p role="alert">{c.screenErrorMessage}</p>
      <button type="button" onClick={reset}>{c.homeLiveRetry}</button>
      <a href={'/?lang=' + locale}>{c.screenErrorHome}</a>
    </main>
  );
}
