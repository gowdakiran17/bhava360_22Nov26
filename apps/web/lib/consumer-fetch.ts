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
type SessionStatus = 'unknown' | 'valid' | 'signed-out' | 'ended' | 'failed';
let sessionStatus: SessionStatus = 'unknown';
let sessionGeneration = 0;
let sessionRead: Promise<Response> | undefined;
const sessionListeners = new Set<() => void>();
const sessionMarker = 'bhava-session-seen';

export function readSessionStatus() { return sessionStatus; }

export function subscribeSessionStatus(listener: () => void) {
  sessionListeners.add(listener);
  return () => { sessionListeners.delete(listener); };
}

function setSessionStatus(status: SessionStatus) {
  if (status === sessionStatus) return;
  sessionStatus = status;
  sessionListeners.forEach(listener => listener());
}

function rememberSession(active: boolean) {
  try {
    if (active) sessionStorage.setItem(sessionMarker, '1');
    else sessionStorage.removeItem(sessionMarker);
  } catch { /* Device storage is optional. */ }
}

function hadSession() {
  if (consumerScope() || sessionStatus === 'valid' || sessionStatus === 'ended') return true;
  try { return sessionStorage.getItem(sessionMarker) === '1'; }
  catch { return false; }
}

const pending = new Map<string, Promise<Response>>();

function network(path: string, init: RequestInit, timeoutMs = consumerTimeoutMs) {
  const signedIn = consumerScope();
  const timeout = AbortSignal.timeout(timeoutMs);
  return fetch('/consumer/' + path, {
    cache: 'no-store',
    ...init,
    signal: init.signal ? AbortSignal.any([init.signal, timeout]) : timeout,
  }).then(response => {
    if (response.status === 401 && signedIn && !path.startsWith('otp/')) {
      window.dispatchEvent(new Event('bhava360:session-expired'));
    }
    return response;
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

function resetSessionReads() {
  sessionGeneration++;
  sessionRead = undefined;
}

export function clearConsumerSession() {
  resetSessionReads();
  invalidateDevice();
  if (consumerScope()) delete document.documentElement.dataset.consumerScope;
  rememberSession(false);
  setSessionStatus('signed-out');
}

function readSession(init: RequestInit, refresh: boolean, confirming = false) {
  const scope = consumerScope();
  const endpoint = scope ? 'session?device=1' : 'session';
  if (sessionRead) return untilAbort(sessionRead.then(response => response.clone()), init.signal);
  const cached = !refresh && sessionStatus !== 'ended' && deviceSession();
  if (cached) {
    rememberSession(true);
    return Promise.resolve(Response.json(cached));
  }
  if (!refresh && ((!scope && sessionStatus === 'signed-out') || sessionStatus === 'ended')) {
    return Promise.resolve(Response.json({ error: 'signIn' }, { status: 401 }));
  }

  const generation = sessionGeneration;
  const sharedInit = { ...init, signal: undefined };
  const request: Promise<Response> = network(endpoint, sharedInit, 4_000).then(async response => {
    const value = response.ok ? await response.clone().json() : undefined;
    if (generation !== sessionGeneration) return readSession(sharedInit, refresh, confirming);
    if (response.ok) {
      if (scope) saveBootstrap('session', value);
      rememberSession(true);
      setSessionStatus('valid');
    } else if (response.status === 401) {
      const ended = hadSession();
      if (ended && sessionStatus !== 'ended') {
        rememberSession(true);
        invalidateDevice();
      }
      setSessionStatus(ended ? 'ended' : 'signed-out');
    } else {
      if (!confirming) setSessionStatus('failed');
    }
    return response;
  }).catch(error => {
    if (!confirming && generation === sessionGeneration) setSessionStatus('failed');
    throw error;
  }).finally(() => {
    if (sessionRead === request) sessionRead = undefined;
  });
  sessionRead = request;
  return untilAbort(request.then(response => response.clone()), init.signal);
}

async function confirmUnauthorized(response: Response, signal?: AbortSignal | null) {
  if (response.status !== 401 || sessionStatus === 'ended' || !hadSession()) return response;
  const session = await readSession({ signal }, true, true);
  // An endpoint failure can only sign the user out when the session check also returns 401.
  return session.status === 401 ? response : new Response(null, { status: 503 });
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
  if (method === 'GET' && route === 'session') return readSession(init, refreshDevice);
  if (method !== 'GET') {
    const response = await network(path, init);
    if (response.ok && (route === 'logout' || route === 'logout-all')) {
      clearConsumerSession();
    } else if (response.ok && route === 'otp/verify') {
      resetSessionReads();
      invalidateDevice();
      rememberSession(true);
      setSessionStatus('valid');
    } else if (response.ok && (route === 'session' || route === 'consents' || /^profiles(?:\/|$)/.test(route))) {
      resetSessionReads();
      invalidateDevice();
    } else if (route !== 'otp/verify' && route !== 'otp/request') {
      return confirmUnauthorized(response, init.signal);
    }
    return response;
  }
  const bootstrap = path === 'profiles' ? path : undefined;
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
      if (response.status === 401) return confirmUnauthorized(response, init.signal);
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
  if (!scope) {
    const response = bootstrap || isPrediction || route === 'dasha'
      ? await retryRead(() => network(path, init), init.signal)
      : await network(path, init);
    return confirmUnauthorized(response, init.signal);
  }
  const cached = bootstrap ? deviceProfiles() : savedConsumer(path, locale, isBackNavigation());
  if (cached !== undefined && !refreshDevice) return Response.json(cached);
  if (!bootstrap && !isPrediction) {
    const response = route === 'dasha'
      ? await retryRead(() => network(path, init), init.signal)
      : await network(path, init);
    return confirmUnauthorized(response, init.signal);
  }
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
  const response = await retryRead(() => {
    checkEpoch();
    let request = pending.get(pendingKey);
    if (!request) {
      request = network(endpoint, { ...init, signal: undefined }).then(async response => {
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
  return confirmUnauthorized(response, init.signal);
}
