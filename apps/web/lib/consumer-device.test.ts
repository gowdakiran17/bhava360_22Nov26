import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { consumerFetch } from './consumer-fetch';
import {
  civilDay, consumerStorageKey, deviceKey, endpointKey, invalidateDevice, savedConsumer, setBackNavigation,
} from './consumer-device';

const profile = { id: 'asha', iana_zone: 'Asia/Kolkata', local_date: '1999-01-20', local_time: '14:00' };
const ravi = { id: 'ravi', iana_zone: 'Asia/Kolkata' };
let active = 'asha';
let scope: string;
let storage: Map<string, string>;
let requests: string[];
const root = { dataset: { consumerScope: '' }, lang: 'en' };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-05T18:29:00Z'));
  scope = 'consumer-test';
  active = 'asha';
  requests = [];
  storage = new Map();
  root.dataset.consumerScope = scope;
  vi.stubGlobal('document', { documentElement: root });
  vi.stubGlobal('location', { pathname: '/', href: 'https://consumer.example.test/' });
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
  vi.stubGlobal('fetch', vi.fn(async (input: string, init: RequestInit) => {
    requests.push(input);
    const url = new URL(input, 'https://consumer.example.test');
    if (url.pathname.endsWith('/switch')) {
      active = 'ravi';
      return Response.json({ active_profile_id: active });
    }
    if (init.method === 'PATCH' || url.pathname.endsWith('/logout')) return Response.json({});
    if (url.pathname.endsWith('/session')) return Response.json({
      active_profile_id: active, locale: 'en', expires: '2026-12-06T20:00:00Z',
    });
    if (url.pathname.endsWith('/profiles')) return Response.json([profile, ravi]);
    return Response.json({ profileId: active, feed: { language: url.searchParams.get('lang') } });
  }));
});
afterEach(() => {
  invalidateDevice();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function bootstrap() {
  await Promise.all([consumerFetch('session'), consumerFetch('profiles')]);
}

it('uses the profile civil date and preserves the previous view until the first new-day read', async () => {
  expect(endpointKey('festivals?month=2026-12&date=2026-12-05&lang=kn'))
    .toBe('festivals?date=2026-12-05&month=2026-12');
  await bootstrap();
  const endpoint = 'home?period=week';
  await Promise.all([consumerFetch(endpoint), consumerFetch(endpoint)]);
  await bootstrap();
  await consumerFetch(endpoint);
  expect(requests).toHaveLength(3);
  expect(deviceKey(endpoint, 'en')).toEqual({
    profile: 'asha', date: '2026-12-05', locale: 'en', endpoint,
  });
  vi.setSystemTime(new Date('2026-12-05T18:31:00Z'));
  expect(civilDay('Asia/Kolkata')).toBe('2026-12-06');
  expect(savedConsumer(endpoint, 'en')).toBeUndefined();
  expect(savedConsumer(endpoint, 'en', true)).toMatchObject({ profileId: 'asha' });
  setBackNavigation(true);
  await consumerFetch(endpoint);
  expect(requests).toHaveLength(3);
  expect(savedConsumer(endpoint, 'en')).toBeUndefined();
  setBackNavigation(false);
  await consumerFetch(endpoint);
  await consumerFetch(endpoint);
  expect(requests).toHaveLength(4);
  expect(savedConsumer(endpoint, 'en')).toMatchObject({ profileId: 'asha' });
});

it('isolates profile and locale, scrubs birth details, and clears the device on sign-out', async () => {
  await bootstrap();
  const profiles = await (await consumerFetch('profiles')).json();
  expect(profiles[0]).not.toHaveProperty('local_date');
  expect(storage.get(consumerStorageKey)).not.toContain('14:00');
  await consumerFetch('chart', {}, 'en');
  await consumerFetch('chart', {}, 'hi');
  expect(savedConsumer('chart', 'hi')).toMatchObject({ feed: { language: 'hi' } });
  expect(savedConsumer('chart', 'en')).toMatchObject({ feed: { language: 'en' } });
  await consumerFetch('profiles/ravi/switch', { method: 'POST' });
  expect(savedConsumer('chart', 'hi', true)).toBeUndefined();
  await bootstrap();
  await consumerFetch('chart', {}, 'hi');
  expect(savedConsumer('chart', 'hi')).toMatchObject({ profileId: 'ravi' });
  await consumerFetch('session', { method: 'PATCH' });
  expect(savedConsumer('chart', 'hi', true)).toBeUndefined();
  await bootstrap();
  await consumerFetch('chart');
  await consumerFetch('logout', { method: 'POST' });
  expect(storage.has(consumerStorageKey)).toBe(false);
  root.dataset.consumerScope = '';
  await consumerFetch('chart');
  expect(storage.has(consumerStorageKey)).toBe(false);
});

it('caches report details by kind, civil day and locale and clears them on account changes', async () => {
  const career = 'report-area?area=career';
  const western = 'report-area?area=western';
  await bootstrap();
  await consumerFetch(career, {}, 'en');
  await consumerFetch(career, {}, 'en');
  expect(requests.filter(path => path.includes('area=career'))).toHaveLength(1);
  expect(savedConsumer(career, 'en')).toMatchObject({ profileId: 'asha', feed: { language: 'en' } });
  expect(savedConsumer(western, 'en')).toBeUndefined();
  expect(savedConsumer(career, 'kn')).toBeUndefined();
  await consumerFetch(career, {}, 'kn');
  expect(savedConsumer(career, 'kn')).toMatchObject({ feed: { language: 'kn' } });
  vi.setSystemTime(new Date('2026-12-05T18:31:00Z'));
  expect(savedConsumer(career, 'kn')).toBeUndefined();
  await consumerFetch('profiles/ravi/switch', { method: 'POST' });
  await bootstrap();
  await consumerFetch(career, {}, 'kn');
  expect(savedConsumer(career, 'kn')).toMatchObject({ profileId: 'ravi' });
  await consumerFetch('session', { method: 'PATCH' });
  expect(savedConsumer(career, 'kn', true)).toBeUndefined();
  await bootstrap();
  await consumerFetch(western);
  await consumerFetch('logout', { method: 'POST' });
  expect(savedConsumer(western, 'en', true)).toBeUndefined();
});
