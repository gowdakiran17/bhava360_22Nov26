'use client';

import type { ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { AppBar, BottomNav, Card, ToneTag } from '@bhava360/ui';
import './flow.css';

export type LabelledTone = 'Supportive' | 'Steady' | 'Take care';

export function FlowShell({ locale, title, back, action, children, footer, tab = 'more' }: {
  locale: Locale; title: string; back: () => void; action?: ReactNode;
  children: ReactNode; footer?: ReactNode; tab?: 'home' | 'more';
}) {
  const c = catalogue(locale);
  const href = (path: string) => path + '?lang=' + locale;
  return (
    <main className="phone-shell cf-shell" lang={locale}>
      <AppBar variant="page" title={title} backLabel={c.dsBack} onBack={back} action={action} />
      <div className="cf-content">{children}</div>
      {footer && <div className="cf-footer">{footer}</div>}
      <BottomNav floating active={tab} label={c.navigation}
        hrefs={{ home: href('/'), chart: href('/chart'), planning: href('/planning'), ask: href('/ask'), more: href('/more') }}
        labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }} />
    </main>
  );
}

export function Emphasis({ text }: { text: string }) {
  const [before, accent, after] = text.split('*');
  return <>{before}{accent && <em>{accent}</em>}{after}</>;
}

export function FlowHero({ locale, eyebrow, label, tone, heading, children }: {
  locale: Locale; eyebrow: string; label?: string; tone?: LabelledTone; heading: string; children?: ReactNode;
}) {
  return <section className="cf-hero">
    <div className="cf-line">
      <span className="cf-eyebrow">{eyebrow}</span>
      {tone && (label ? <span className="cf-pill" data-tone={tone}>{label}</span> : <ToneTag tone={tone} locale={locale} />)}
    </div>
    <h1 className="display"><Emphasis text={heading} /></h1>
    {children}
  </section>;
}

export function PendingSection({ title, locale }: { title?: string; locale: Locale }) {
  return <Card title={title}><p className="cf-muted">{catalogue(locale).comingSoon}</p></Card>;
}
