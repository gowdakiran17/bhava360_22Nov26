import type { Locale } from '@bhava360/i18n';

export function rememberLocale(value: Locale, { clearOverride = true } = {}) {
  const localHTTP =
    location.protocol === 'http:' &&
    ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  document.cookie =
    'bhava-lang=' +
    value +
    '; Path=/; SameSite=Lax; Max-Age=31536000' +
    (localHTTP ? '' : '; Secure');
  const url = new URL(location.href);
  if (clearOverride && url.searchParams.has('lang')) {
    // Remove the override before the UI changes language so a reload uses the cookie.
    url.searchParams.delete('lang');
    window.history.replaceState(null, '', url);
  }
}
