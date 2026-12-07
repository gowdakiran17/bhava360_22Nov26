'use client';

import { useSyncExternalStore, type ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, GlyphIcon } from '@bhava360/ui';
import './more.css';
import './tools.css';

export function toolsHref(path: string, locale: Locale) {
  const [route, hash] = path.split('#');
  const [pathname, search] = route.split('?');
  const query = new URLSearchParams(search);
  query.set('lang', locale);
  return pathname + '?' + query + (hash ? '#' + hash : '');
}

function subscribeOffline(update: () => void) {
  window.addEventListener('offline', update);
  window.addEventListener('online', update);
  return () => {
    window.removeEventListener('offline', update);
    window.removeEventListener('online', update);
  };
}

export function useToolsOffline() {
  return useSyncExternalStore(subscribeOffline, () => !navigator.onLine, () => false);
}

export function ToolsShell({ title, locale, back, action, children }: {
  title: string; locale: Locale; back?: string; action?: ReactNode; children: ReactNode;
}) {
  const c = catalogue(locale);
  const offline = useToolsOffline();
  const href = (path: string) => toolsHref(path, locale);
  return <main className="phone-shell more-page" lang={locale}>
    <header className="tools-header">
      {back && <a href={href(back)} aria-label={c.dsBack} onClick={event => {
        if (!document.referrer || new URL(document.referrer).origin !== location.origin) return;
        event.preventDefault();
        history.back();
      }}><GlyphIcon name="back" size={23} /></a>}
      <h1>{title}</h1>
      {action}
    </header>
    <div className="more-content">
      {offline && <p role="status" className="tools-result">{c.offlineTitle}</p>}
      {children}
    </div>
    <BottomNav floating active="more" label={c.navigation}
      hrefs={{ home: href('/'), chart: href('/chart'), planning: href('/planning'), ask: href('/ask'), more: href('/more') }}
      labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }} />
  </main>;
}
