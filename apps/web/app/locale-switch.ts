import type { Locale } from '@bhava360/i18n';
import { rememberLocale } from './more/locale';

export function changeLocale(
  value: Locale,
  path: string,
  query: URLSearchParams,
  router: { replace: (href: string) => void; refresh: () => void },
) {
  rememberLocale(value);
  void fetch('/consumer/session', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ locale: value }),
  }).catch(() => {});

  // Let Next finish restoring the URL written by rememberLocale before navigating.
  queueMicrotask(() => {
    if (query.has('lang')) {
      const next = new URLSearchParams(query);
      next.delete('lang');
      router.replace(path + (next.size ? '?' + next : ''));
    }
    router.refresh();
  });
}
