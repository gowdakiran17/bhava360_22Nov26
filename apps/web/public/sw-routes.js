export function strategy(request, origin) {
  const url = new URL(request.url);
  if (
    request.method !== 'GET' ||
    url.origin !== origin ||
    url.pathname === '/consumer' ||
    url.pathname.startsWith('/consumer/')
  )
    return 'network';
  if (request.mode === 'navigate') return 'navigation';
  if (url.pathname.startsWith('/_next/static/')) return 'static';
  if (url.pathname.startsWith('/icons/') || url.pathname === '/favicon.ico')
    return 'installed';
  return 'network';
}
export function cacheable(response) {
  const type = response.headers
    .get('content-type')
    ?.split(';')[0]
    .trim()
    .toLowerCase();
  return (
    response.status === 200 &&
    !response.redirected &&
    !!type &&
    type !== 'text/html' &&
    type !== 'application/xhtml+xml'
  );
}
