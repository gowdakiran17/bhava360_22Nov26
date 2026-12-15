'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Button, Card, Skeleton } from '@bhava360/ui';
import { SignInMoon } from '../signin/moon';

type CopyKey = Extract<keyof ReturnType<typeof catalogue>, `fig.onboarding.${string}`>;
export function onboardingCopy(locale: Locale) {
  const copy = catalogue(locale);
  return (key: CopyKey extends `fig.onboarding.${infer S}` ? S : never) =>
    copy[`fig.onboarding.${key}`];
}

export function OnboardingHeader({ title, back, backLabel }: {
  title: string;
  back?: string | (() => void);
  backLabel: string;
}) {
  return <header className="onboarding-header">
    {typeof back === 'function' ? <button type="button" onClick={back} aria-label={backLabel}>←</button> :
      back && <a href={back} aria-label={backLabel}>←</a>}
    <h1>{title}</h1>
  </header>;
}

export type FirstLookData = {
  birth: string;
  rising: string | null;
  star: string | null;
  period: string | null;
  risingNote?: string | null;
  starNote?: string | null;
  periodNote?: string | null;
  unknownTime: boolean;
};

export function FirstLook({ locale, data, back, next, save, loading = false }: {
  locale: Locale;
  data?: FirstLookData;
  back: string;
  next: string;
  save: boolean;
  loading?: boolean;
}) {
  const c = catalogue(locale), t = onboardingCopy(locale);
  const cards = [
    { title: t('first-look.1'), value: data?.rising, note: data?.risingNote },
    { title: t('first-look.3'), value: data?.star, note: data?.starNote },
    { title: c.homeLife, value: data?.period, note: data?.periodNote },
  ];
  return <>
    <OnboardingHeader title={t('first-look.title')} back={back} backLabel={c.dsBack} />
    {data && <p>{data.birth}</p>}
    {cards.map(({ title, value, note }, index) => <Card key={title} title={title}>
      {value && <strong>{value}</strong>}
      {note && <p>{note}</p>}
      {loading && <Skeleton locale={locale} label={c.loadingContent} />}
      {!loading && !value && !note && <p>{data?.unknownTime ? index === 0 ? c.homeV13AddTime : c.homeV13NeedsTime : c.homeV15Unavailable}</p>}
    </Card>)}
    <p className="onboarding-small">{c.footer}</p>
    <footer className="onboarding-actions">
      <a className="button primary" href={next}>{save ? t('first-look.6') : t('building-your-chart.2')}</a>
      {save && <p className="onboarding-small">{t('first-look.7')}</p>}
    </footer>
  </>;
}

const optionalConsentKeys = ['ai', 'updates', 'analytics'] as const;
export type ConsentSelections = { adult: boolean; terms: boolean; birthDetails: boolean } &
  Record<typeof optionalConsentKeys[number], boolean>;

export function OnboardingConsent({ locale, pending, error, back, onSubmit, legalLinks, offline }: {
  locale: Locale;
  pending: boolean;
  error?: string;
  offline?: boolean;
  back: string;
  legalLinks?: ReactNode;
  onSubmit: (selection: ConsentSelections) => void;
}) {
  const c = catalogue(locale), t = onboardingCopy(locale);
  const [adult, setAdult] = useState(false);
  const [birthDetails, setBirthDetails] = useState(false);
  const [optional, setOptional] = useState({ ai: false, updates: false, analytics: false });
  const labels = [
    [t('consent.6'), t('consent.7')],
    [t('consent.8')],
    [t('consent.9'), t('consent.10')],
  ];
  return <form className="onboarding-flow" onSubmit={(event) => {
    event.preventDefault();
    if (adult && birthDetails && !pending && !offline) onSubmit({ adult, terms: adult, birthDetails, ...optional });
  }}>
    <OnboardingHeader title={t('consent.title')} back={back} backLabel={c.dsBack} />
    <p>{t('consent.1')}</p>
    <Card title={t('consent.2')}>
      <label className="onboarding-option"><input type="checkbox" checked={adult}
        onChange={event => setAdult(event.target.checked)} required />{t('consent.3')}</label>
      <label className="onboarding-option"><input type="checkbox" checked={birthDetails}
        onChange={event => setBirthDetails(event.target.checked)} required />{t('consent.4')}</label>
      {legalLinks}
    </Card>
    <Card title={t('consent.5')}>
      {optionalConsentKeys.map((key, index) => <label className="onboarding-option" key={key}>
        <input type="checkbox" role="switch" checked={optional[key]}
          onChange={event => setOptional({ ...optional, [key]: event.target.checked })} />
        <span>{labels[index][0]}{labels[index][1] && <small>{labels[index][1]}</small>}</span>
      </label>)}
    </Card>
    <p className="onboarding-small">{t('consent.11')}</p>
    {offline && <p role="status">{c.offlineBody}</p>}
    {error && <p role="alert">{error}</p>}
    <footer className="onboarding-actions">
      <Button type="submit" loading={pending} disabled={!adult || !birthDetails || offline}>{t('consent.12')}</Button>
    </footer>
  </form>;
}

export function Reminders({ locale, onAllow, onSkip, disabled }: {
  locale: Locale;
  disabled?: boolean;
  onAllow: () => void;
  onSkip: () => void;
}) {
  const t = onboardingCopy(locale);
  const [interactive, setInteractive] = useState(false);
  useEffect(() => setInteractive(true), []);
  return <>
    <SignInMoon className="onboarding-orb" />
    <h1>{t('allow-reminders.1')}</h1>
    <p>{t('allow-reminders.2')}</p>
    <footer className="onboarding-actions">
      <Button disabled={disabled || !interactive} onClick={onAllow}>{t('allow-reminders.3')}</Button>
      <Button variant="ghost" disabled={disabled || !interactive} onClick={onSkip}>{t('allow-reminders.4')}</Button>
    </footer>
  </>;
}
