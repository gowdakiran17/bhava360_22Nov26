const appPage = /^(?:\/$|\/(?:ask|chart|more|notifications|panchang|planning|practices)(?:\/|$))/;
const appOrigin = 'https://app.invalid';

export function returnToPath(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') ||
      /[\\\u0000-\u001f\u007f]/.test(value)) return;
  const url = new URL(value, appOrigin);
  if (url.origin === appOrigin && appPage.test(url.pathname)) {
    return url.pathname + url.search + url.hash;
  }
}

export function withReturnTo(href: string, returnTo?: string) {
  return returnTo ? href + '&returnTo=' + encodeURIComponent(returnTo) : href;
}
