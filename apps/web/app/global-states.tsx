import type { ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Button, Card, EmptyState, GlyphIcon, Chip, Skeleton, Toast } from '@bhava360/ui';
import './global-states.css';

type Icon = Parameters<typeof GlyphIcon>[0]['name'];

export function StateMessage({ title, body, icon, tone = 'calm', children }: {
  title: string;
  body: string;
  icon: Icon;
  tone?: 'calm' | 'warn';
  children?: ReactNode;
}) {
  return <section className="global-state" data-tone={tone}>
    <EmptyState heading="h2" title={title} icon={<span className="global-state-icon"><GlyphIcon name={icon} size={27} /></span>}>
      <p>{body}</p>
      {children && <div className="global-state-actions">{children}</div>}
    </EmptyState>
  </section>;
}

export function StateLink({ href, children, secondary }: { href: string; children: ReactNode; secondary?: boolean }) {
  return <a className={secondary ? 'global-state-secondary' : 'global-state-link'} href={href}>{children}</a>;
}

export function LoadState({ locale, kind, retry }: { locale: Locale; kind: 'home' | 'chart'; retry?: () => void }) {
  const c = catalogue(locale);
  return kind === 'chart' ? (
    <div className="state-loading state-loading-chart">
      <div className="state-segments"><span>{c.chartSouth}</span><span>{c.chartNorth}</span></div>
      <Skeleton locale={locale} label={c.statePlacing} initialMessage={c.statePlacing} retry={retry}>
        <div className="state-loading-block" aria-hidden="true" />
      </Skeleton>
    </div>
  ) : (
    <div className="state-loading state-loading-home" role="status" aria-busy="true" aria-label={c.loadingContent}>
      <div className="state-loading-block" aria-hidden="true" />
      <div className="state-loading-block" aria-hidden="true" />
      <div className="state-loading-block" aria-hidden="true" />
    </div>
  );
}

export function CouldNotLoad({ locale, retry }: { locale: Locale; retry?: () => void }) {
  const c = catalogue(locale);
  return <StateMessage tone="warn" icon="info" title={c.stateErrorTitle} body={c.stateErrorBody}>
    {retry && <Button onClick={retry}>{c.homeLiveRetry}</Button>}
    <StateLink secondary href={`/more?lang=${locale}#more-support`}>{c.stateHelp}</StateLink>
  </StateMessage>;
}

export function SavedToast({ locale, visible }: { locale: Locale; visible: boolean }) {
  return <div className="state-saved-toast"><Toast message={visible ? catalogue(locale).stateSaved : ''} /></div>;
}

export function ComingSoonState({ locale }: { locale: Locale }) {
  const c = catalogue(locale);
  return <div className="state-coming-soon">
    <Card>
      <Chip>{c.comingSoon}</Chip>
      <h2>{c.statePeriodTitle}</h2>
      <p>{c.statePeriodBody}</p>
    </Card>
    <div className="state-loading-block" aria-hidden="true" />
  </div>;
}

export function RemindersOff({ locale }: { locale: Locale }) {
  const c = catalogue(locale);
  return <aside className="state-warning">
    <strong>{c.stateRemindTitle}</strong>
    <p>{c.stateRemindBody}</p>
    <Button disabled>{c.statePhoneSettings}</Button>
  </aside>;
}
