'use client';

import { useEffect, useState } from 'react';
import { catalogue, legalNotice, type Locale } from '@bhava360/i18n';
import { Button, Card, GlyphIcon, ProfileSwitcher, Skeleton, SunOrb } from '@bhava360/ui';
import { deviceKey, savedConsumer, saveConsumer } from '../../lib/consumer-device';
import { withReturnTo } from '../../lib/return-to';
import { rememberLocale } from '../more/locale';
import { ConsumerError, consumer } from '../signin/consumer';
import { BirthDetails } from './birth-details';
import { firstLookData, type LookChart, type LookDasha, type LookProfile } from './first-look-data';
import { FirstLook, OnboardingHeader, Reminders, onboardingCopy, type FirstLookData } from './onboarding-views';
import { useOffline } from './use-offline';
import { onboardingLinks, welcomeRedirect } from './navigation';

type Session = { active_profile_id: string | null };
const cacheRoute = 'view:first-look';

export function Welcome({ locale, step, signedIn, returnTo }: {
  locale: Locale;
  step?: string;
  signedIn: boolean;
  returnTo?: string;
}) {
  const c = catalogue(locale), t = onboardingCopy(locale);
  const offline = useOffline();
  const [selected, setSelected] = useState(locale);
  const [reminderError, setReminderError] = useState('');
  const [pending, setPending] = useState(false);
  const { home, signIn, welcome } = onboardingLinks(locale);
  const link = (destination: string, language = locale) => withReturnTo('/welcome?step=' + destination + '&lang=' + language, returnTo);

  useEffect(() => {
    if (step || !signedIn) return;
    const request = new AbortController();
    void welcomeRedirect(locale, request.signal).then(destination => {
      if (destination && !request.signal.aborted) location.replace(destination);
    }).catch(() => {
      // A temporary service failure leaves the Welcome actions available.
    });
    return () => request.abort();
  }, [locale, signedIn, step]);

  async function reminders(allow: boolean) {
    if (pending || offline) return;
    setPending(true);
    setReminderError('');
    try {
      if (allow) {
        const permission = typeof Notification === 'undefined' ? 'denied' :
          Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
        if (permission === 'granted')
          await consumer(locale, 'consents', { body: { updates: true, consent_version: legalNotice.version } });
      }
      const session = await consumer<Session>(locale, 'session');
      const profiles = await consumer<{ id: string; relation: string }[]>(locale, 'profiles');
      const first = profiles.find(profile => profile.relation === 'self') ?? profiles[0];
      if (first && !session.active_profile_id)
        await consumer(locale, 'profiles/' + encodeURIComponent(first.id) + '/switch', { body: {} });
      location.assign(first ? returnTo ?? home : link('birth'));
    } catch (failure) {
      if (failure instanceof ConsumerError && failure.status === 401) return location.assign(withReturnTo(signIn, returnTo));
      setReminderError(c.unavailable);
      setPending(false);
    }
  }

  if (step === 'birth' && signedIn) return <main className="onboarding-flow" lang={locale}>
    <BirthDetails locale={locale} back={link('language')} next={link('building')} />
  </main>;
  if (step === 'building' || step === 'first-look') return <LookStep locale={locale} building={step === 'building'} returnTo={returnTo} />;
  if (step === 'reminders' && signedIn) return <main className="onboarding-flow" lang={locale}>
    {offline && <p role="status">{c.offlineBody}</p>}
    <Reminders locale={locale} disabled={pending || offline} onAllow={() => void reminders(true)} onSkip={() => void reminders(false)} />
    {reminderError && <p role="alert">{reminderError}</p>}
  </main>;
  if (step === 'language') return <main className="onboarding-flow" lang={locale}>
    <OnboardingHeader title={t('choose-language.title')} back={welcome} backLabel={c.dsBack} />
    <p>{t('choose-language.1')}</p>
    <Card>
      {([
        ['en', c.english, t('choose-language.2')],
        ['kn', t('choose-language.3'), c.kannada],
        ['hi', c.namesHindi, c.hindi],
      ] as const).map(([code, title, detail]) => <label className="onboarding-option" key={code}>
        <input type="radio" name="onboarding-language" checked={selected === code} onChange={() => setSelected(code)} />
        <span><strong lang={code}>{title}</strong><small>{detail}</small></span>
      </label>)}
    </Card>
    <p className="onboarding-small">{t('choose-language.4')}</p>
    <footer className="onboarding-actions">
      <Button loading={pending} onClick={async () => {
        setPending(true);
        rememberLocale(selected, { clearOverride: false });
        if (signedIn) {
          await fetch('/consumer/session', {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ locale: selected }),
          }).catch(() => {});
        }
        location.assign(signedIn ? link('birth', selected) : withReturnTo('/signin?lang=' + selected, returnTo));
      }}>{t('choose-language.5')}</Button>
    </footer>
  </main>;

  const benefits = [
    ['sun', t('welcome.3')], ['family', t('welcome.4')],
    ['chart', t('welcome.5')], ['chat', t('welcome.6')],
  ] as const;
  return <main className="onboarding-flow" lang={locale}>
    <span className="onboarding-orb"><SunOrb /></span>
    <h1>{t('welcome.1')}</h1>
    <p>{t('welcome.2')}</p>
    <Card>
      {benefits.map(([icon, label]) => <div className="onboarding-option" key={icon}>
        <GlyphIcon name={icon} size={20} /><span>{label}</span>
      </div>)}
    </Card>
    <footer className="onboarding-actions">
      <a className="button primary" href={link('language')}>{t('welcome.7')}</a>
      <a className="button ghost" href={signedIn ? home : signIn}>{t('welcome.8')}</a>
    </footer>
  </main>;
}

function LookStep({ locale, building, returnTo }: { locale: Locale; building: boolean; returnTo?: string }) {
  const c = catalogue(locale), t = onboardingCopy(locale);
  const { signIn, home } = onboardingLinks(locale);
  const link = (step: string) => withReturnTo('/welcome?step=' + step + '&lang=' + locale, returnTo);
  const [data, setData] = useState<FirstLookData>();
  const [profiles, setProfiles] = useState<LookProfile[]>([]);
  const [active, setActive] = useState('');
  const [swapping, setSwapping] = useState(false);
  const [switchOpen, setSwitchOpen] = useState(false);
  const [error, setError] = useState(false);
  const [offline, setOffline] = useState(false);
  const [revision, retry] = useState(0);

  useEffect(() => {
    const abort = new AbortController();
    const options = { signal: abort.signal };
    async function load() {
      try {
        if (!navigator.onLine) throw new Error();
        const [session, rows] = await Promise.all([
          consumer<Session>(locale, 'session', options),
          consumer<LookProfile[]>(locale, 'profiles', options),
        ]);
        if (abort.signal.aborted) return;
        const id = session.active_profile_id;
        if (!id) return location.replace(link('birth'));
        setProfiles(rows);
        setActive(id);
        const [details, chart, periods] = await Promise.allSettled([
          consumer<LookProfile[]>(locale, 'profiles?places=1', options),
          consumer<LookChart>(locale, 'chart', options),
          consumer<LookDasha>(locale, 'dasha', options),
        ]);
        if (abort.signal.aborted) return;
        for (const response of [chart, periods]) {
          if (response.status === 'rejected' && response.reason instanceof ConsumerError) {
            if (response.reason.status === 401) return location.replace(withReturnTo(signIn, returnTo));
            if (response.reason.status === 409) return location.replace(link('birth'));
          }
        }
        if (chart.status === 'rejected' && periods.status === 'rejected') throw chart.reason;
        const profile = (details.status === 'fulfilled' ? details.value : rows).find(row => row.id === id);
        if (!profile) throw new Error();
        const result = firstLookData(locale, profile, chart.status === 'fulfilled' ? chart.value : undefined,
          periods.status === 'fulfilled' ? periods.value : undefined);
        setData(result);
        setError([details, chart, periods].some(response => response.status === 'rejected'));
        setOffline(false);
        const key = deviceKey(cacheRoute, locale);
        if (key) saveConsumer(key, { ...result, birth: profile.display_name });
      } catch (failure) {
        if (abort.signal.aborted) return;
        if (failure instanceof ConsumerError && failure.status === 401) return location.replace(withReturnTo(signIn, returnTo));
        const saved = savedConsumer<FirstLookData>(cacheRoute, locale, true);
        if (saved) setData(saved);
        setOffline(!navigator.onLine);
        setError(navigator.onLine || !saved);
      }
    }
    function online() { retry(value => value + 1); }
    function disconnected() { setOffline(true); }
    window.addEventListener('online', online);
    window.addEventListener('offline', disconnected);
    void load();
    return () => {
      abort.abort();
      window.removeEventListener('online', online);
      window.removeEventListener('offline', disconnected);
    };
  }, [locale, revision, signIn, returnTo]);

  async function switchProfile(id: string) {
    if (offline || swapping || id === active) return;
    setSwapping(true);
    try {
      await consumer(locale, 'profiles/' + encodeURIComponent(id) + '/switch', { body: {} });
      setData(undefined);
      setSwitchOpen(false);
      retry(value => value + 1);
    } catch {
      setError(true);
    } finally {
      setSwapping(false);
    }
  }

  return <main className="onboarding-flow" lang={locale}>
    {offline && <p role="status">{c.offlineBody}</p>}
    {building ? <>
      <span className="onboarding-orb"><SunOrb /></span>
      <h1>{t('building-your-chart.1')}</h1>
      {data && <p>{t('building-your-chart.details').replace('{birth}', data.birth.split(' · ').slice(1).join(', ') || data.birth)}</p>}
      <Skeleton locale={locale} label={c.loadingContent} />
      <a className="onboarding-text-link" href={link('first-look')}>{t('building-your-chart.2')}</a>
    </> : <>
      <FirstLook locale={locale} data={data} back={link('building')} next={returnTo ?? home} save={false}
        loading={!data && !error && !offline} />
      {profiles.length > 1 && <Button variant="ghost" disabled={offline} onClick={() => setSwitchOpen(true)}>
        {c.reportsProfileSwitch}
      </Button>}
      <ProfileSwitcher locale={locale} profiles={profiles.map(profile => ({ id: profile.id, name: profile.display_name }))}
        selected={active} open={switchOpen} onClose={() => setSwitchOpen(false)} onSelect={switchProfile} />
    </>}
    {error && <Card><p role="alert">{c.unavailable}</p>
      <Button variant="ghost" onClick={() => { setError(false); retry(value => value + 1); }}>{c.homeLiveRetry}</Button>
    </Card>}
  </main>;
}
