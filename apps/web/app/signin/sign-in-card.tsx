'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Button, Card } from '@bhava360/ui';
import { readSessionStatus, subscribeSessionStatus } from '../../lib/consumer-fetch';
import { returnToPath, withReturnTo } from '../../lib/return-to';
import './sign-in-card.css';

export function useSessionStatus() {
  return useSyncExternalStore(subscribeSessionStatus, readSessionStatus, () => 'unknown');
}

export function SignInCard({ locale, retry, retrying, errorTitle }: {
  locale: Locale; retry?: () => void; retrying?: boolean; errorTitle?: string;
}) {
  const c = catalogue(locale);
  const status = useSessionStatus();
  const ended = status === 'ended';
  const [returnTo, setReturnTo] = useState<string>();
  useEffect(() => {
    setReturnTo(returnToPath(location.pathname + location.search + location.hash));
  }, [locale, status]);
  return (
    <Card title={ended ? c.sessionEnded : retry ? errorTitle ?? c.unavailable : c.loginToSeeDay}>
      <a className="login-card-link" href={withReturnTo('/signin?lang=' + locale, returnTo)}>
        {ended ? c.sessionSignInAgain : c.signIn}
      </a>
      {retry && <Button variant="secondary" onClick={retry} loading={retrying}>{errorTitle ? c.homeLiveRetry : c.sessionRetry}</Button>}
    </Card>
  );
}
