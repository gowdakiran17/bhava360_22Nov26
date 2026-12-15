import type { Locale } from '@bhava360/i18n';

const schema = 2;
export const consumerStorageKey = 'bhava-consumer-v2';
const maxStorage = 1_500_000;
type Session = { active_profile_id: string | null; locale: Locale; expires: string };
type Profile = { id: string; iana_zone: string };
type Entry = { page?: string; profile: string; date: string; locale: Locale; endpoint: string; value: unknown };
type Device = { schema: number; scope: string; epoch: string; session?: Session; profiles?: Profile[]; entries: Entry[] };

export function civilDay(zone: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    calendar: 'iso8601', numberingSystem: 'latn', timeZone: zone,
  }).formatToParts(now);
  return ['year', 'month', 'day'].map(field => parts.find(part => part.type === field)?.value).join('-');
}

export function endpointKey(endpoint: string) {
  const [route, query] = endpoint.split('?');
  const params = new URLSearchParams(query);
  params.delete('lang');
  params.sort();
  return route + (params.size ? '?' + params : '');
}

function currentChart(entry: Entry) {
  if (entry.endpoint !== 'view:chart' && entry.endpoint.split('?')[0] !== 'chart') return true;
  if (entry.endpoint.startsWith('chart?') && new URLSearchParams(entry.endpoint.split('?')[1]).has('view')) return true;
  type ChartResponse = { chart?: object | null };
  const response = entry.endpoint === 'view:chart'
    ? (entry.value as { data?: ChartResponse | null } | null)?.data
    : entry.value as ChartResponse | null;
  const chart = response?.chart;
  return chart === null || (typeof chart === 'object' && Object.hasOwn(chart, 'navamsa')) ||
    (entry.endpoint === 'view:chart' && response === null);
}

export function cacheEntry<T>(entries: Entry[], key: Omit<Entry, 'value'>, stale = false): T | undefined {
  return entries.find(entry =>
    entry.profile === key.profile && entry.locale === key.locale &&
    entry.endpoint === key.endpoint && currentChart(entry) && (stale ? entry.date <= key.date : entry.date === key.date),
  )?.value as T | undefined;
}

// The editor still uses its live response. Saved reads contain no birth fields.
const birthField = /^(local_date|local_time|birth_date|birth_time|birth_city|birth_instant|birthZone|birthPlace|birth_place|birthInstant|birthInstantUtc|birthDate|birthTime|place_id|latitude|longitude)$/;
function deviceJSON(value: unknown) {
  return JSON.stringify(value, (key, field: unknown) => birthField.test(key) ? undefined : field);
}

export function consumerScope() {
  return typeof document === 'undefined' ? '' : document.documentElement.dataset.consumerScope ?? '';
}

let volatile: Device | undefined;
let persistent = true;
let removedLegacy = false;
function read(): Device | undefined {
  const scope = consumerScope();
  if (!scope) return;
  let stored = volatile;
  if (persistent) {
    try {
      if (!removedLegacy) {
        localStorage.removeItem('bhava-consumer-v1');
        localStorage.removeItem('bhava360-consumer-v1');
        removedLegacy = true;
      }
      stored = JSON.parse(localStorage.getItem(consumerStorageKey) ?? 'null') ?? undefined;
    } catch {
      persistent = false;
    }
  }
  if (stored && (typeof stored.schema !== 'number' || stored.schema < schema)) {
    if (persistent) {
      try {
        localStorage.removeItem(consumerStorageKey);
      } catch {
        persistent = false;
      }
    }
    volatile = undefined;
    return;
  }
  if (stored?.scope !== scope || !Array.isArray(stored.entries)) return;
  if (stored.session && !(Date.parse(stored.session.expires) > Date.now())) return;
  return stored;
}

function write(device: Device) {
  let serialized = deviceJSON(device);
  while (serialized.length > maxStorage && device.entries.length) {
    device.entries.shift();
    serialized = deviceJSON(device);
  }
  volatile = JSON.parse(serialized);
  if (persistent) {
    try {
      localStorage.setItem(consumerStorageKey, serialized);
    } catch {
      persistent = false;
    }
  }
}

let historyUrl: string | null | undefined;

export function setBackNavigation(back: boolean) {
  historyUrl = back ? location.href : null;
}

export function isBackNavigation() {
  if (typeof location === 'undefined') return false;
  if (historyUrl !== undefined) return historyUrl === location.href;
  return (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)
    ?.type === 'back_forward';
}

let generation = 0;
export function deviceEpoch() {
  return JSON.stringify([consumerScope(), generation, read()?.epoch]);
}

export function prepareDevice() {
  const scope = consumerScope();
  if (scope && !read()) write({ schema, scope, epoch: globalThis.crypto.randomUUID(), entries: [] });
}

export function invalidateDevice() {
  if (typeof document === 'undefined') return;
  generation++;
  historyUrl = null;
  volatile = undefined;
  try {
    localStorage.removeItem(consumerStorageKey);
  } catch {
    persistent = false;
  }
}

export function askPreferenceKey(profile?: string) {
  const scope = consumerScope();
  return scope && profile ? 'bhava360.ask.no-history.' + scope + '.' + profile : null;
}

export function clearAskCache(profile: string) {
  const device = read();
  if (!device) return;
  device.entries = device.entries.filter(entry => entry.profile !== profile || !entry.endpoint.startsWith('ask-history'));
  device.epoch = globalThis.crypto.randomUUID();
  write(device);
}

export function deviceSession() {
  return read()?.session;
}
export function deviceProfiles() {
  return read()?.profiles;
}

export function saveBootstrap(path: 'session' | 'profiles', value: unknown) {
  const scope = consumerScope();
  if (!scope) return;
  const device = read() ?? { schema, scope, epoch: globalThis.crypto.randomUUID(), entries: [] };
  if (path === 'session') {
    const session = value as Session;
    if (!(Date.parse(session.expires) > Date.now())) return;
    device.session = session;
  } else if (Array.isArray(value)) {
    device.profiles = JSON.parse(deviceJSON(value));
  }
  write(device);
}

export function deviceLocale(value?: string | null): Locale {
  if (value === 'en' || value === 'kn' || value === 'hi') return value;
  const lang = typeof document === 'undefined' ? undefined : document.documentElement.lang;
  return lang === 'kn' || lang === 'hi' ? lang : 'en';
}

export function deviceKey(endpoint: string, locale: Locale, now = new Date()) {
  const device = read();
  const profile = device?.session?.active_profile_id;
  const zone = device?.profiles?.find(row => row.id === profile)?.iana_zone;
  if (!profile || !zone) return;
  try {
    return { profile, date: civilDay(zone, now), locale, endpoint: endpointKey(endpoint) };
  } catch {
    return;
  }
}

export function savedConsumer<T>(endpoint: string, locale: Locale, stale = false): T | undefined {
  const key = deviceKey(endpoint, locale);
  if (key) return cacheEntry<T>(read()?.entries ?? [], key, stale);
}

export function saveConsumer(key: Omit<Entry, 'value'>, value: unknown) {
  const device = read();
  if (!device?.session || device.session.active_profile_id !== key.profile) return;
  const safe = JSON.parse(deviceJSON(value));
  device.entries = device.entries.filter(entry =>
    entry.profile !== key.profile || entry.locale !== key.locale || entry.endpoint !== key.endpoint,
  );
  device.entries.push({
    ...key, value: safe,
    ...(key.endpoint.startsWith('view:') ? { page: location.pathname } : {}),
  });
  write(device);
}


// A document navigation can paint its server shell before React hydrates.
export const consumerDeviceBootstrap = `try {
  const root = document.documentElement;
  const cache = JSON.parse(localStorage.getItem('${consumerStorageKey}'));
  if (cache?.schema >= ${schema} && root.dataset.consumerScope && cache.scope === root.dataset.consumerScope &&
      Date.parse(cache.session?.expires) > Date.now() &&
      cache.entries.some(entry => entry.page === location.pathname &&
        entry.profile === cache.session.active_profile_id && entry.locale === root.lang)) {
    root.dataset.consumerCached = '1';
  }
} catch {}`;
