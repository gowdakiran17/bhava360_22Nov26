'use client';

import { accountPremiumCopy, catalogue, type Locale } from '@bhava360/i18n';
import { ActiveSessions } from './active-sessions';
import { Button, Card, EmptyState, Sheet } from '@bhava360/ui';
import { useState } from 'react';
import { AccountActions, AccountLinkButton, AccountNotice, AccountScreen } from '../account-screen';

export type AccountAction = (kind: 'export' | 'delete' | 'logout' | 'logout-all') => Promise<void>;

export function AccountRequests({ view, locale, submit, offline }: {
  view: 'devices' | 'export' | 'delete' | 'deleted';
  locale: Locale; submit?: AccountAction; offline?: boolean;
}) {
  const c = catalogue(locale);
  const t = accountPremiumCopy[locale];
  const [confirm, setConfirm] = useState(false);
  const [typed, setTyped] = useState('');
  const [received, setReceived] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const back = '/more/me?view=privacy&lang=' + locale;
  const title = view === 'devices' ? t['signed-in-devices.title'] : view === 'export' ? c.meDownload
    : view === 'delete' ? t['delete-account.title'] : t['account-deleted.1'];

  async function request(kind: Parameters<AccountAction>[0]) {
    if (!submit || pending || offline) return;
    setPending(true);
    setError(false);
    try {
      await submit(kind);
      if (kind === 'export') setReceived(true);
      setConfirm(false);
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  return <AccountScreen title={title} locale={locale} nav={view !== 'deleted'}>
    {offline && <AccountNotice title={c.offlineTitle}>{c.offlineBody}</AccountNotice>}
    {view === 'devices' && <>
      <ActiveSessions locale={locale} offline={offline} />
      <Button disabled={offline} onClick={() => setConfirm(true)}>{t['signed-in-devices.4']}</Button>
    </>}
    {view === 'export' && <>
      <p>{t['export-my-data.1']}</p>
      {received && <AccountNotice title={t['export-my-data.2']}>{t['export-my-data.3']}</AccountNotice>}
      <Button loading={pending} disabled={offline || received || !submit} onClick={() => void request('export')}>{t['export-my-data.4']}</Button>
    </>}
    {view === 'delete' && <>
      <AccountNotice title={t['delete-account.1']}>{t['delete-account.2']}</AccountNotice>
      <Card><h2>{t['delete-account.3']}</h2><p>{t['delete-account.4']}</p></Card>
      <label className="account-fields">{t['delete-account.5']}
        <input value={typed} onChange={event => setTyped(event.target.value)} placeholder={t['delete-account.6']} autoComplete="off" />
      </label>
      <AccountActions>
        <Button disabled={offline || typed.trim() !== t['delete-account.6']} onClick={() => setConfirm(true)}>{t['delete-account.7']}</Button>
        <a className="button ghost account-link-button" href={back}>{t['delete-account.8']}</a>
      </AccountActions>
    </>}
    {view === 'deleted' && <EmptyState title={t['account-deleted.1']}>
      <p>{t['account-deleted.2']}</p><AccountLinkButton href={'/welcome?lang=' + locale}>{t['account-deleted.3']}</AccountLinkButton>
    </EmptyState>}
    {error && !confirm && <p role="alert">{c.meLaneRetry}</p>}
    <Sheet open={confirm} title={view === 'delete' ? title : t['signed-in-devices.4']} closeLabel={c.closeSheet}
      onClose={() => { if (!pending) { setError(false); setConfirm(false); } }}>
      <p>{view === 'delete' ? t['delete-account-confirm.1'] : t['sign-out.1']}</p>
      {error && <p role="alert">{c.meLaneRetry}</p>}
      <AccountActions>
        <Button loading={pending} disabled={offline || !submit} onClick={() => void request(view === 'delete' ? 'delete' : 'logout-all')}>
          {view === 'delete' ? t['delete-account-confirm.2'] : t['signed-in-devices.4']}
        </Button>
        <Button variant="ghost" disabled={pending} onClick={() => { setError(false); setConfirm(false); }}>{t['sign-out.2']}</Button>
      </AccountActions>
    </Sheet>
  </AccountScreen>;
}
