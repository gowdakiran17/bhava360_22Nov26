import type { Locale } from '@bhava360/i18n';

export function changeLocale(
  value: Locale,
  path: string,
  query: URLSearchParams,
  router: { replace: (href: string) => void; refresh: () => void },
) {
  const localHTTP =
    location.protocol === 'http:' &&
    ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  document.cookie =
    'bhava-lang=' +
    value +
    '; Path=/; SameSite=Lax; Max-Age=31536000' +
    (localHTTP ? '' : '; Secure');
  void fetch('/consumer/session', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ locale: value }),
  }).catch(() => {});
  if (query.has('lang')) {
    const next = new URLSearchParams(query);
    next.delete('lang');
    router.replace(path + (next.size ? '?' + next : ''));
  }
  router.refresh();
}
