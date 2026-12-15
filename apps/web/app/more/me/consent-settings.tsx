'use client';

import { accountPremiumCopy, catalogue, type Locale } from '@bhava360/i18n';
import { Button, Card, Sheet } from '@bhava360/ui';
import { useState } from 'react';
import { localizedDateTime } from '../../../lib/time-range';
import { AccountActions, AccountRow } from '../account-screen';

export type AlertChannel = 'morning' | 'reminders' | 'rahu' | 'festivals';
export type SettingsConsent = 'analytics' | 'updates' | 'history' | AlertChannel;
export type SettingsConsentFeed = Partial<Record<SettingsConsent, boolean>>;

export function ConsentSettings({ view, locale, offline, consents, change, clear, error }: {
  view: 'privacy' | 'notifications'; locale: Locale; offline: boolean;
  consents?: SettingsConsentFeed; change?: (purpose: SettingsConsent, granted: boolean) => void;
  clear?: () => Promise<void>; error?: boolean;
}) {
  const c = catalogue(locale);
  const t = accountPremiumCopy[locale];
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [clearFailed, setClearFailed] = useState(false);
  const [cleared, setCleared] = useState(false);
  const href = (value: string) => '/more/me?view=' + value + '&lang=' + locale;
  const time = localizedDateTime(locale, { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC' });
  const clock = (hour: string) => time(new Date('2027-01-01T' + hour + ':00:00Z'));

  function toggle(title: string, detail: string | undefined, purpose: SettingsConsent) {
    return <label className="account-toggle">
      <span>{title}{detail && <small>{detail}</small>}</span>
      <input type="checkbox" role="switch" checked={consents?.[purpose] ?? false}
        disabled={offline || !change || consents?.[purpose] === undefined}
        onChange={event => change?.(purpose, event.target.checked)} />
    </label>;
  }

  if (view === 'notifications') return <>
    <Card>
      {toggle(t['notification-settings.1'], t['notification-settings.morning'].replace('{time}', clock('08')), 'morning')}
      {toggle(t['notification-settings.2'], t['notification-settings.3'], 'reminders')}
      {toggle(t['notification-settings.4'], t['notification-settings.5'], 'rahu')}
      {toggle(t['notification-settings.6'], undefined, 'festivals')}
      {toggle(t['notification-settings.7'], undefined, 'updates')}
    </Card>
    <label className="account-fields">{t['notification-settings.8']}
      <input readOnly value={clock('22') + ' – ' + clock('07')} />
    </label>
    <small>{t['notification-settings.note']}</small>
    {error && <p role="alert">{c.meLaneRetry}</p>}
  </>;

  return <>
    <Card>
      {toggle(t['privacy-data.1'], t['privacy-data.device'], 'history')}
      {toggle(c.meLaneImprove, t['privacy-data.3'], 'analytics')}
    </Card>
    <Card>
      <AccountRow title={c.meDownload} detail={t['privacy-data.4']} href={href('export')} />
      <AccountRow title={t['privacy-data.5']} detail={t['privacy-data.6']} onClick={() => { setCleared(false); setOpen(true); }} />
      <AccountRow title={t['privacy-data.7']} detail={t['privacy-data.8']} href={href('delete')} />
    </Card>
    {error && <p role="alert">{c.meLaneRetry}</p>}
    {cleared && <p role="status">{t['privacy-data.cleared']}</p>}
    <Sheet open={open} title={t['privacy-data.5']} closeLabel={c.closeSheet} onClose={() => { if (!pending) setOpen(false); }}>
      <p>{t['privacy-data.6']}</p>
      {clearFailed && <p role="alert">{c.meLaneRetry}</p>}
      <AccountActions>
        <Button loading={pending} disabled={offline || !clear} onClick={async () => {
          if (!clear) return;
          setPending(true);
          setClearFailed(false);
          try { await clear(); setCleared(true); setOpen(false); }
          catch { setClearFailed(true); }
          finally { setPending(false); }
        }}>{t['privacy-data.5']}</Button>
        <Button variant="ghost" disabled={pending} onClick={() => setOpen(false)}>{t['sign-out.2']}</Button>
      </AccountActions>
    </Sheet>
  </>;
}
