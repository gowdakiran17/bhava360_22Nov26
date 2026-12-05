'use client';

import { ErrorFallback, useErrorLocale } from './error-fallback';

export default function ErrorPage({ reset }: { reset: () => void }) {
  const locale = useErrorLocale();
  return <ErrorFallback locale={locale} reset={reset} />;
}
