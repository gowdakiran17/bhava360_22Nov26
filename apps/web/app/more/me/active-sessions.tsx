'use client';

import { useEffect, useState } from 'react';
import { accountPremiumCopy, catalogue, type Locale } from '@bhava360/i18n';
import { Button, Card } from '@bhava360/ui';
import { consumer } from '../../signin/consumer';

type Session = { current: boolean; expires: string };

export function ActiveSessions({ locale, offline }: { locale: Locale; offline?: boolean }) {
  const c = catalogue(locale);
  const t = accountPremiumCopy[locale];
  const [rows, setRows] = useState<Session[]>();
  const [retry, setRetry] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (offline) return;
    const controller = new AbortController();
    setFailed(false);
    setRows(undefined);
    void consumer<Session[]>(locale, 'sessions', { signal: controller.signal }).then(data => {
      if (!controller.signal.aborted) setRows(data);
    }, () => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [locale, offline, retry]);
  if (offline) return null;
  if (failed) return <Card><p role="alert">{c.homeV15Unavailable}</p><Button onClick={() => setRetry(n => n + 1)}>{c.homeLiveRetry}</Button></Card>;
  if (!rows) return <p role="status">{c.loadingContent}</p>;
  const format = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  return <>{rows.map(({ current, expires }, index) => <Card key={index}>
    <h2>{current ? t['sessions.current'] : t['sessions.other']}</h2>
    <p>{t['sessions.expiry'].replace('{date}', format.format(new Date(expires)))}</p>
  </Card>)}</>;
}
