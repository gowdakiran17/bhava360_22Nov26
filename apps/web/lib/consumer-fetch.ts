import type { Locale } from '@bhava360/i18n';
import {
  consumerScope, deviceEpoch, deviceKey, deviceLocale, deviceProfiles, deviceSession,
  invalidateDevice, isBackNavigation, prepareDevice, saveBootstrap, saveConsumer, savedConsumer,
} from './consumer-device';

const consumerTimeoutMs = 15_000;
const predictions = new Set([
  'home', 'chart', 'transits', 'planner', 'planner-dates', 'panchang', 'festivals',
  'reports', 'year-ahead', 'report-area', 'brands', 'compatibility', 'new-clothes', 'dates', 'baby-names',
]);
const pending = new Map<string, Promise<Response>>();

function network(path: string, init: RequestInit) {
  const timeout = AbortSignal.timeout(consumerTimeoutMs);
  return fetch('/consumer/' + path, {
    cache: 'no-store',
    ...init,
    signal: init.signal ? AbortSignal.any([init.signal, timeout]) : timeout,
  });
}

function untilAbort<T>(request: Promise<T>, signal?: AbortSignal | null): Promise<T> {
  if (!signal) return request;
  return new Promise((resolve, reject) => {
    const cancel = () => reject(signal.reason);
    if (signal.aborted) cancel();
    else signal.addEventListener('abort', cancel, { once: true });
    void request.then(resolve, reject).finally(() => signal.removeEventListener('abort', cancel));
  });
}

const retryDelays = [2_000, 4_000, 8_000];
const retryStatuses = new Set([502, 503, 504]);

async function backoff(ms: number, signal?: AbortSignal | null) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await untilAbort(new Promise<void>(resolve => { timer = setTimeout(resolve, ms); }), signal);
  } finally {
    clearTimeout(timer);
  }
}

async function retryRead(request: () => Promise<Response>, signal?: AbortSignal | null) {
  for (const delay of retryDelays) {
    signal?.throwIfAborted();
    try {
      const response = await request();
      if (!retryStatuses.has(response.status)) return response;
    } catch (error) {
      signal?.throwIfAborted();
      // Fetch rejects with TypeError on network failures and TimeoutError on deadline.
      if (!(error instanceof TypeError) && !(error instanceof DOMException && error.name === 'TimeoutError'))
        throw error;
    }
    await backoff(delay, signal);
  }
  signal?.throwIfAborted();
  return request();
}

export async function consumerFetch(
  path: string,
  { refreshDevice = false, ...init }: RequestInit & { refreshDevice?: boolean } = {},
  language?: Locale,
) {
  init.signal?.throwIfAborted();
  const [route, query] = path.split('?');
  const method = (init.method ?? 'GET').toUpperCase();
  const scope = consumerScope();
  if (method !== 'GET') {
    if (route === 'logout' || route === 'logout-all' || route === 'otp/verify') invalidateDevice();
    const response = await network(path, init);
    if (response.ok && (route === 'logout' || route === 'logout-all')) {
      if (scope) delete document.documentElement.dataset.consumerScope;
      invalidateDevice();
    } else if (response.ok && (route === 'session' || route === 'consents' || /^profiles(?:\/|$)/.test(route))) {
      invalidateDevice();
    } else if (response.status === 401 && scope) invalidateDevice();
    return response;
  }
  const bootstrap = path === 'session' || path === 'profiles' ? path : undefined;
  const isPrediction = predictions.has(route);
  const params = new URLSearchParams(query);
  const locale = language ?? deviceLocale(params.get('lang'));
  if (route === 'home' && params.has('areas')) {
    params.set('lang', locale);
    const endpoint = route + '?' + params;
    const key = deviceKey(endpoint, locale);
    const epoch = deviceEpoch();
    function offlineResponse() {
      const cached = savedConsumer<object>(endpoint, locale);
      return cached && Response.json(cached, { headers: { 'x-bhava-offline': '1' } });
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const cached = offlineResponse();
      if (cached) return cached;
    }
    try {
      const response = await retryRead(() => network(endpoint, init), init.signal);
      if (response.status === 401 && scope) invalidateDevice();
      if (response.status !== 401 && key && epoch !== deviceEpoch())
        throw new DOMException('The consumer session changed', 'AbortError');
      if (retryStatuses.has(response.status)) return offlineResponse() ?? response;
      if (response.ok && key) {
        const value = await response.clone().json();
        if (epoch === deviceEpoch() && value?.profileId === key.profile) saveConsumer(key, value);
      }
      return response;
    } catch (error) {
      init.signal?.throwIfAborted();
      if (epoch !== deviceEpoch()) throw error;
      const cached = offlineResponse();
      if (!cached) throw error;
      return cached;
    }
  }
  // These reads also originate from notices and Me, including before device bootstrap.
  if (route === 'chart' || route === 'dasha') {
    params.set('lang', locale);
    path = route + '?' + params;
  }
  if (!scope) return bootstrap || isPrediction || route === 'dasha'
    ? retryRead(() => network(path, init), init.signal)
    : network(path, init);
  const cached = bootstrap === 'session' ? deviceSession()
    : bootstrap === 'profiles' ? deviceProfiles() : savedConsumer(path, locale, isBackNavigation());
  if (cached !== undefined && !refreshDevice) return Response.json(cached);
  if (!bootstrap && !isPrediction) {
    const response = route === 'dasha'
      ? await retryRead(() => network(path, init), init.signal)
      : await network(path, init);
    if (response.status === 401) invalidateDevice();
    return response;
  }
  if (bootstrap === 'session') params.set('device', '1');
  if (isPrediction) params.set('lang', locale);
  const endpoint = route + (params.size ? '?' + params : '');
  prepareDevice();
  const key = isPrediction ? deviceKey(path, locale) : undefined;
  const epoch = deviceEpoch();
  const pendingKey = JSON.stringify([scope, epoch, key, endpoint]);
  function checkEpoch() {
    if (deviceEpoch() !== epoch)
      throw new DOMException('The consumer session changed', 'AbortError');
  }
  return retryRead(() => {
    checkEpoch();
    let request = pending.get(pendingKey);
    if (!request) {
      request = network(endpoint, { ...init, signal: undefined }).then(async response => {
        if (response.status === 401 && deviceEpoch() === epoch) invalidateDevice();
        if (response.ok) {
          const value = await response.clone().json();
          if (deviceEpoch() === epoch) {
            if (bootstrap) saveBootstrap(bootstrap, value);
            else if (key && value?.profileId === key.profile) saveConsumer(key, value);
          }
        }
        return response;
      }).finally(() => pending.delete(pendingKey));
      pending.set(pendingKey, request);
    }
    return untilAbort(request.then(response => {
      if (response.status !== 401) checkEpoch();
      return response.clone();
    }), init.signal);
  }, init.signal);
}
