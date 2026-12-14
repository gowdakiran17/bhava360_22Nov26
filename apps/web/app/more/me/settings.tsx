'use client';

import { accountPremiumCopy, catalogue, decisionsPremiumCatalogue, type Locale } from '@bhava360/i18n';
import { Button, Card, Sheet, useTheme } from '@bhava360/ui';
import { useEffect, useState, type ReactNode } from 'react';
import { AccountActions, AccountNotice, AccountRow, AccountScreen } from '../account-screen';
import { AccountStatus } from '../account-status';
import { useAccount } from '../account';
import { legalHref } from '../../legal/links';
import { AccountRequests, type AccountAction } from './account-requests';
import { ConsentSettings } from './consent-settings';
import { BirthForm } from './birth-form';
import { formatProfile } from './profile';

export type SettingsView = 'home' | 'privacy' | 'notifications' | 'edit' | 'devices' | 'export' | 'delete' | 'deleted';
type SheetName = 'language' | 'theme' | 'signout';

export function AccountSettings({ locale, view, submit, consentSettings }: {
  locale: Locale; view: SettingsView; submit?: (locale: Locale, kind: Parameters<AccountAction>[0]) => Promise<void>;
  consentSettings?: (props: { locale: Locale; view: SettingsView; active: string; offline: boolean }) => ReactNode;
}) {
  const account = useAccount(locale, true);
  const c = catalogue(account.locale);
  const t = accountPremiumCopy[account.locale];
  const { choice, choose } = useTheme();
  const [sheet, setSheet] = useState<SheetName>();
  const [offline, setOffline] = useState(false);
  const [actionError, setActionError] = useState(false);
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener('offline', update);
    window.addEventListener('online', update);
    return () => {
      window.removeEventListener('offline', update);
      window.removeEventListener('online', update);
    };
  }, []);
  const href = (path: string) => path + (path.includes('?') ? '&' : '?') + 'lang=' + account.locale;
  const settingsHref = (value: SettingsView) => href('/more/me?view=' + value);
  const active = account.profiles.find(profile => profile.id === account.active);
  const profile = active && formatProfile(active, account.locale, account.profiles.indexOf(active), account.city);
  const themes = [
    { value: 'system', label: c.devGallerySystem, detail: t['theme.1'] },
    { value: 'light', label: c.themeLight, detail: t['theme.2'] },
    { value: 'dark', label: c.themeDark, detail: t['theme.3'] },
  ] as const;
  const languages = [
    { value: 'en', label: catalogue('en').english },
    { value: 'kn', label: catalogue('kn').kannada, detail: catalogue('en').kannada },
    { value: 'hi', label: catalogue('hi').hindi, detail: catalogue('en').hindi },
  ] as const;

  if (view === 'deleted') return <AccountRequests view={view} locale={locale} />;
  if (account.status === 'ready' && (view === 'devices' || view === 'export' || view === 'delete')) {
    return <AccountRequests key={view} view={view} locale={account.locale} offline={offline}
      submit={submit && (kind => submit(account.locale, kind))} />;
  }
  const title = view === 'edit' && profile ? t['edit-profile.title'].replace('{name}', profile.name)
    : view === 'notifications' ? c.settingsNotifications : view === 'privacy' ? t['privacy-data.title']
    : view === 'devices' ? t['signed-in-devices.title'] : view === 'export' ? c.meDownload
    : view === 'delete' ? t['delete-account.title'] : t['me.title'];

  async function signOut() {
    setPending(true);
    setActionError(false);
    try {
      if (submit) await submit(account.locale, 'logout');
      else await account.signOut();
      setSheet(undefined);
    } catch {
      setActionError(true);
    } finally {
      setPending(false);
    }
  }

  return <AccountScreen title={title} locale={account.locale} back={view === 'home' ? '/more' : '/more/me'}>
    {offline && <AccountNotice title={c.offlineTitle}>{c.offlineBody}</AccountNotice>}
    {account.status !== 'ready' && <AccountStatus status={account.status} locale={account.locale} retry={account.refresh} />}
    {account.status === 'empty' && <AccountRow title={c.settingsProfiles} href={href('/more/me/family')} />}
    {view === 'home' && <>
      <Card>
        {profile ? <>
          <h2>{profile.name}</h2>{profile.birth && <p>{profile.birth}</p>}
          <a href={settingsHref('edit')}>{active?.time_precision === 'unknown' ? t['edit-profile.add-time'] : t['me.1']}</a>
          {account.profiles.length > 1 && <select aria-label={c.settingsProfiles} value={account.active ?? ''}
            disabled={offline} onChange={event => void account.select(event.target.value)}>
            {account.profiles.map(item => <option value={item.id} key={item.id}>{item.display_name}</option>)}
          </select>}
        </> : account.status === 'ready' ? <a href={href('/more/me/family?add=1')}>{c.addProfile}</a>
          : <p>{account.status === 'loading' ? c.peopleLoading : offline ? c.offlineBody : c.homeV15Unavailable}</p>}
      </Card>
      <Card>
        <AccountRow title={c.settingsProfiles} href={href('/more/me/family')} />
        <AccountRow title={c.peopleLanguage} detail={c[account.locale === 'kn' ? 'kannada' : account.locale === 'hi' ? 'hindi' : 'english']} onClick={() => setSheet('language')} />
        <AccountRow title={c.meTheme} detail={themes.find(option => option.value === choice)?.label} onClick={() => setSheet('theme')} />
        <AccountRow title={c.settingsNotifications} href={settingsHref('notifications')} />
        <AccountRow title={decisionsPremiumCatalogue(account.locale).dpPremium} detail={t['me.3']} href={href('/more/premium')} />
        <AccountRow title={t['me.4']} href={settingsHref('devices')} />
      </Card>
      <Card>
        <AccountRow title={t['me.5']} href={settingsHref('privacy')} />
        <AccountRow title={t['me.6']} href={href('/support')} />
        <AccountRow title={c.terms} href={legalHref('terms', account.locale, 'settings')} />
        <AccountRow title={t['me.7']} href={legalHref('privacy', account.locale, 'settings')} />
        <AccountRow title={t['me.8']} href={legalHref('refunds', account.locale, 'settings')} />
        <AccountRow title={t['me.9']} href={legalHref('disclaimer', account.locale, 'settings')} />
      </Card>
      <AccountActions>
        <Button variant="ghost" disabled={offline || !active} onClick={() => setSheet('signout')}>{c.meSignOut}</Button>
        <a className="button ghost account-link-button" href={settingsHref('delete')}>{t['me.10']}</a>
      </AccountActions>
      <small>{t['me.11']}</small>
    </>}
    {view === 'edit' && active && <fieldset disabled={offline}>
      <BirthForm key={active.id} profile={active} locale={account.locale} savedCity={account.city}
        onSave={() => window.location.assign(href('/more/me'))} />
      <AccountRow title={t['edit-profile.9']} href={href('/more/me/family')} />
    </fieldset>}
    {(view === 'privacy' || view === 'notifications') && (active && consentSettings
      ? consentSettings({ locale: account.locale, view, active: active.id, offline })
      : <ConsentSettings view={view} locale={account.locale} offline={offline} />)}
    <Sheet open={Boolean(sheet)} closeLabel={c.closeSheet} onClose={() => { if (!pending) setSheet(undefined); }}
      title={sheet === 'language' ? c.peopleLanguage : sheet === 'theme' ? c.meTheme : c.meSignOut}>
      {sheet === 'language' && <div className="account-options">
        {languages.map(option => <label key={option.value}><span lang={option.value}>{option.label}
          {'detail' in option && <small lang="en">{option.detail}</small>}</span>
          <input type="radio" name="account-language" disabled={offline} checked={(account.pendingLocale ?? account.locale) === option.value}
            onChange={() => { account.changeLocale(option.value); setSheet(undefined); }} /></label>)}
      </div>}
      {sheet === 'theme' && <div className="account-options">
        {themes.map(option => <label key={option.value}><span>{option.label}<small>{option.detail}</small></span>
          <input type="radio" name="account-theme" checked={choice === option.value}
            onChange={() => { choose(option.value); setSheet(undefined); }} /></label>)}
      </div>}
      {sheet === 'signout' && <AccountActions>
        <p>{t['sign-out.1']}</p>
        {actionError && <p role="alert">{c.meLaneRetry}</p>}
        <Button loading={pending} disabled={offline} onClick={() => void signOut()}>{c.meSignOut}</Button>
        <Button variant="ghost" disabled={pending} onClick={() => setSheet(undefined)}>{t['sign-out.2']}</Button>
      </AccountActions>}
    </Sheet>
  </AccountScreen>;
}
