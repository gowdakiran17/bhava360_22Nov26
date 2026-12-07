'use client';

import { catalogue, type Locale } from '@bhava360/i18n';
import { AppBar, BottomNav, Card, GlyphIcon } from '@bhava360/ui';
import type { ReactNode } from 'react';
import './account-screen.css';

export function AccountScreen({ title, locale, back = '/more/me', children, nav = true }: {
  title: string; locale: Locale; back?: string; children: ReactNode; nav?: boolean;
}) {
  const c = catalogue(locale);
  const href = (path: string) => path + '?lang=' + locale;
  return <main className="account-screen" lang={locale} data-nav={nav}>
    <AppBar variant="page" title={title} backLabel={c.dsBack} onBack={() => {
      if (document.referrer && new URL(document.referrer).origin === location.origin) history.back();
      else location.assign(href(back));
    }} />
    <h1 className="account-visually-hidden">{title}</h1>
    <div className="account-body">{children}</div>
    {nav && <BottomNav floating active="more" label={c.navigation}
      labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }}
      hrefs={{ home: href('/'), chart: href('/chart'), planning: href('/planning'), ask: href('/ask'), more: href('/more') }} />}
  </main>;
}

export function AccountRow({ title, detail, href, onClick }: {
  title: string; detail?: string; href?: string; onClick?: () => void;
}) {
  const content = <><span><strong>{title}</strong>{detail && <small>{detail}</small>}</span>
    <GlyphIcon name="chev" size={16} /></>;
  if (href) return <a className="account-row" href={href}>{content}</a>;
  return <button type="button" className="account-row" onClick={onClick}>{content}</button>;
}

export function AccountNotice({ title, children }: { title: string; children: ReactNode }) {
  return <Card><div className="account-notice" role="status"><strong>{title}</strong><p>{children}</p></div></Card>;
}

export function AccountLinkButton({ href, children }: { href: string; children: ReactNode }) {
  return <a className="button primary account-link-button" href={href}>{children}</a>;
}

export function AccountActions({ children }: { children: ReactNode }) {
  return <div className="account-actions">{children}</div>;
}
