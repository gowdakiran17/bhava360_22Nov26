'use client';

import { CouldNotLoad } from './global-states';
import { useEffect, useState } from 'react';
import { type Locale } from '@bhava360/i18n';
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
  return (
    <main className="screen-error" lang={locale}>
      <CouldNotLoad locale={locale} retry={reset} />
    </main>
  );
}
