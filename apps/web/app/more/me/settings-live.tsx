'use client';

import { useEffect, useState } from 'react';
import type { Locale } from '@bhava360/i18n';
import { consumerFetch } from '../../../lib/consumer-fetch';
import { invalidateDevice } from '../../../lib/consumer-device';
import { consumer } from '../../signin/consumer';
import { clearMeDevice } from './data';
import { ConsentSettings, type SettingsConsent, type SettingsConsentFeed } from './consent-settings';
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
  delete document.documentElement.dataset.consumerScope;
  invalidateDevice();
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
    void consumer<ConsentRecord[]>(locale, 'consents', { signal: controller.signal }).then(
      rows => { if (!controller.signal.aborted) { setConsents(displayConsents(rows)); setError(false); } },
      () => { if (!controller.signal.aborted) setError(true); },
    );
    return () => controller.abort();
  }, [locale, offline]);

  async function change(purpose: SettingsConsent, granted: boolean) {
    setPending(true);
    setError(false);
    try {
      const rows = await consumer<ConsentRecord[]>(locale, 'consents', {
        body: { consent_version: 'account-settings-v1', [purpose]: granted },
      });
      setConsents(displayConsents(rows));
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
