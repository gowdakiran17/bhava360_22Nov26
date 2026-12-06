import { catalogue, type Locale } from '@bhava360/i18n';
import { Button, EmptyState, Skeleton } from '@bhava360/ui';
import { SignInCard } from '../signin/sign-in-card';
import type { AccountStatus as Status } from './account';

export function AccountStatus({ status, locale, retry }: {
  status: Status;
  locale: Locale;
  retry: () => void;
}) {
  const c = catalogue(locale);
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
