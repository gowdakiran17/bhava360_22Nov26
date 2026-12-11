import { catalogue, type Locale } from '@bhava360/i18n';
import { Button, EmptyState, Skeleton } from '@bhava360/ui';
import { SignInCard, useSessionStatus } from '../signin/sign-in-card';
import { SessionCheckNotice } from '../signin/session-fallback';
import type { AccountStatus as Status } from './account';

export function AccountStatus({ status, locale, retry }: {
  status: Status;
  locale: Locale;
  retry: () => void;
}) {
  const c = catalogue(locale);
  const sessionFailed = useSessionStatus() === 'failed';
  if (sessionFailed && (status === 'loading' || status === 'error')) {
    return <SessionCheckNotice locale={locale} title={c.unavailable} />;
  }
  if (status === 'ready') return null;
  if (status === 'signed-out') return <SignInCard locale={locale} />;
  if (status === 'loading') return <Skeleton locale={locale} label={c.peopleLoading} retry={retry} />;
  if (status === 'empty') return <EmptyState title={c.dsEmpty} />;
  return (
    <EmptyState title={c.unavailable}>
      <Button variant="secondary" onClick={retry}>{c.homeLiveRetry}</Button>
    </EmptyState>
  );
}
