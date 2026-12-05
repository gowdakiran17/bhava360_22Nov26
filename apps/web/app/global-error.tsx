'use client';

import { ErrorFallback, useErrorLocale } from './error-fallback';

export default function GlobalError({ reset }: { reset: () => void }) {
  const locale = useErrorLocale();
  return (
    <html lang={locale}>
      <body className="screen-error-body">
        <ErrorFallback locale={locale} reset={reset} />
      </body>
    </html>
  );
}
