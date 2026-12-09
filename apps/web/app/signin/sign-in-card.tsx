'use client';

import { useSyncExternalStore } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Button, Card } from '@bhava360/ui';
import { readSessionStatus, subscribeSessionStatus } from '../../lib/consumer-fetch';
import './sign-in-card.css';

export function useSessionStatus() {
  return useSyncExternalStore(subscribeSessionStatus, readSessionStatus, () => 'unknown');
}

export function SignInCard({ locale, retry, retrying }: {
  locale: Locale; retry?: () => void; retrying?: boolean;
}) {
  const c = catalogue(locale);
  const status = useSessionStatus();
  const ended = status === 'ended';
  return (
    <Card title={ended ? c.sessionEnded : retry ? c.unavailable : c.loginToSeeDay}>
      <a className="login-card-link" href={'/signin?lang=' + locale}>
        {ended ? c.sessionSignInAgain : c.signIn}
      </a>
      {retry && <Button variant="secondary" onClick={retry} loading={retrying}>{c.sessionRetry}</Button>}
    </Card>
  );
}
