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

export async function consumerFetch(path: string, init: RequestInit = {}, language?: Locale) {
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
  if (!scope) return network(path, init);
  const params = new URLSearchParams(query);
  const locale = language ?? deviceLocale(params.get('lang'));
  const bootstrap = path === 'session' || path === 'profiles' ? path : undefined;
  const cached = bootstrap === 'session' ? deviceSession()
    : bootstrap === 'profiles' ? deviceProfiles() : savedConsumer(path, locale, isBackNavigation());
  if (cached !== undefined) return Response.json(cached);
  const isPrediction = predictions.has(route);
  if (!bootstrap && !isPrediction) {
    const response = await network(path, init);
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
    if (response.status !== 401 && deviceEpoch() !== epoch)
      throw new DOMException('The consumer session changed', 'AbortError');
    return response.clone();
  }), init.signal);
}
