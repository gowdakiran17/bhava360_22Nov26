const consumerTimeoutMs = 15_000;

export function consumerFetch(path: string, init: RequestInit = {}) {
  const timeout = AbortSignal.timeout(consumerTimeoutMs);
  return fetch('/consumer/' + path, {
    cache: 'no-store',
    ...init,
    signal: init.signal ? AbortSignal.any([init.signal, timeout]) : timeout,
  });
}
