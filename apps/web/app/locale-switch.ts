import { consumerFetch } from '../lib/consumer-fetch';
import type { Locale } from '@bhava360/i18n';
import { rememberLocale } from './more/locale';

export function changeLocale(
  value: Locale,
  path: string,
  query: URLSearchParams,
  router: { replace: (href: string) => void; refresh: () => void },
) {
  void consumerFetch('session', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ locale: value }),
  }).catch(() => {}).finally(() => {
    const hadOverride = query.has('lang');
    rememberLocale(value);
    queueMicrotask(() => {
      if (hadOverride) {
        const next = new URLSearchParams(query);
        next.delete('lang');
        router.replace(path + (next.size ? '?' + next : ''));
      }
      router.refresh();
    });
  });
}
