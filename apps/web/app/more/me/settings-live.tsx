'use client';

import { useEffect, useState } from 'react';
import type { Locale } from '@bhava360/i18n';
import { askPreferenceKey, clearAskCache } from '../../../lib/consumer-device';
import { clearConsumerSession, consumerFetch } from '../../../lib/consumer-fetch';
import { consumer } from '../../signin/consumer';
import { clearMeDevice } from './data';
import { ConsentSettings, type AlertChannel, type SettingsConsent, type SettingsConsentFeed } from './consent-settings';
import { AccountSettings, type SettingsView } from './settings';
import type { AccountAction } from './account-requests';

type ConsentRecord = { purpose: string; granted: boolean };
export function displayConsents(records: ConsentRecord[]): SettingsConsentFeed {
  return {
    analytics: records.filter(record => record.purpose === 'analytics').at(-1)?.granted ?? false,
    updates: records.filter(record => record.purpose === 'updates').at(-1)?.granted ?? false,
  };
}

async function submit(locale: Locale, kind: Parameters<AccountAction>[0]) {
  if (kind === 'export' || kind === 'delete') {
    await consumer(locale, 'requests', { body: { kind } });
  } else {
    await consumer(locale, kind, { body: {} });
  }
  if (kind === 'export') return;
  if (kind === 'delete') clearConsumerSession();
  try { clearMeDevice(); } catch { /* The server has already revoked the session. */ }
  window.location.assign(kind === 'delete' ? '/more/me?view=deleted&lang=' + locale : '/signin?lang=' + locale);
}

function LiveConsentSettings({ locale, view, active, offline }: {
  locale: Locale; view: 'privacy' | 'notifications'; active: string; offline: boolean;
}) {
  const [consents, setConsents] = useState<SettingsConsentFeed>();
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);
  useEffect(() => {
    if (offline) return;
    const controller = new AbortController();
    const { signal } = controller;
    setConsents(undefined);
    setError(false);
    function failed() { if (!signal.aborted) setError(true); }
    void consumer<ConsentRecord[]>(locale, 'consents', { signal }).then(rows => {
      if (!signal.aborted) setConsents(previous => ({ ...previous, ...displayConsents(rows) }));
    }, failed);
    if (view === 'notifications') {
      void consumer<Record<AlertChannel, boolean>>(locale, 'notification-preferences', { signal }).then(rows => {
        if (!signal.aborted) setConsents(previous => ({ ...previous, ...rows }));
      }, failed);
    } else {
      const key = askPreferenceKey(active);
      function sync() {
        try {
          if (!key) return failed();
          const history = localStorage.getItem(key) !== '1';
          setConsents(previous => ({ ...previous, history }));
        } catch { failed(); }
      }
      sync();
      const listener = (event: StorageEvent) => { if (event.key === key) sync(); };
      window.addEventListener('storage', listener, { signal });
    }
    return () => controller.abort();
  }, [locale, offline, active, view]);

  async function change(purpose: SettingsConsent, granted: boolean) {
    setPending(true);
    setError(false);
    try {
      if (purpose === 'history') {
        const key = askPreferenceKey(active);
        if (!key) throw new Error('No active profile');
        if (granted) localStorage.removeItem(key);
        else localStorage.setItem(key, '1');
        setConsents(previous => ({ ...previous, history: granted }));
      } else if (purpose === 'analytics' || purpose === 'updates') {
        const rows = await consumer<ConsentRecord[]>(locale, 'consents', {
          body: { consent_version: 'account-settings-v1', [purpose]: granted },
        });
        setConsents(previous => ({ ...previous, ...displayConsents(rows) }));
      } else {
        const rows = await consumer<Record<AlertChannel, boolean>>(locale, 'notification-preferences', {
          body: { channel: purpose, enabled: granted },
        });
        setConsents(previous => ({ ...previous, ...rows }));
      }
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  async function clear() {
    const response = await consumerFetch('ask/history?profile=' + encodeURIComponent(active), {
      method: 'DELETE', cache: 'no-store',
    }, locale);
    if (!response.ok) throw new Error('Could not clear Ask history');
    clearAskCache(active);
  }

  return <ConsentSettings view={view} locale={locale} offline={offline} error={error} consents={consents}
    change={pending ? undefined : change} clear={clear} />;
}

export function LiveAccountSettings({ locale, view }: { locale: Locale; view: SettingsView }) {
  return <AccountSettings locale={locale} view={view} submit={submit} consentSettings={props =>
    (props.view === 'privacy' || props.view === 'notifications') && <LiveConsentSettings
      key={props.active + ':' + props.locale} locale={props.locale} view={props.view} active={props.active} offline={props.offline} />
  } />;
}
