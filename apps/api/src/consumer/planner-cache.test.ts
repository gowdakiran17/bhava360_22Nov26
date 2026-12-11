import type { Pool } from 'pg';
import { afterEach, expect, it, vi } from 'vitest';
import { consumer } from './api';
import { buildPlanner } from './planner';

vi.mock('./planner', async (importOriginal) => ({
  ...await importOriginal<typeof import('./planner')>(),
  buildPlanner: vi.fn(),
}));

afterEach(() => vi.useRealTimers());

it('shares planner builds and misses after changes to birth details, locale, pin or local day', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-05T18:29:59Z'));
  const profile = {
    id: 'asha', name: 'Asha', city: 'Bengaluru', latitude: 12.9716, longitude: 77.5946,
    timeZone: 'Asia/Kolkata', birth_instant: new Date('1999-01-20T08:30:00Z'), timePrecision: 'known',
  };
  const pool = {
    async query(sql: string) {
      if (sql.startsWith('UPDATE sessions s SET expires_at')) return { rowCount: 1 };
      throw new Error('Unexpected database operation');
    },
    async connect() {
      return {
        async query(sql: string) {
          if (sql.includes('FROM users u JOIN sessions'))
            return { rows: [{ user_id: 'synthetic', locale: 'en', active_profile_id: profile.id }] };
          if (sql.includes('FROM profiles p JOIN places')) return { rows: [profile] };
          if (sql.includes('FROM feature_flags')) return { rows: [{ value: true }] };
          return { rows: [] };
        },
        release() {},
      };
    },
  } as unknown as Pool;
  const settings = {
    environment: 'test', apiOrigin: 'http://localhost:9999', webOrigin: 'http://localhost:3000',
    secret: 'synthetic', delivery: {} as Parameters<typeof consumer>[2]['delivery'],
  };
  const build = vi.mocked(buildPlanner);
  let finish!: (value: Awaited<ReturnType<typeof buildPlanner>>) => void;
  build.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  build.mockImplementation(async ({ id: profileId, city, timeZone }, locale, _rules, _enabled, _env, pin) =>
    ({ profileId, city, timeZone, locale, localDate: pin ?? '2026-12-05', feed: null }),
  );
  const get = async (query = '') => {
    const request = new Request(settings.apiOrigin + '/consumer/planner' + query, {
      headers: { host: 'localhost:9999', cookie: '__Host-bhava-consumer=' + 'x'.repeat(43) },
    });
    const response = await consumer(request, pool, settings);
    expect(response.status).toBe(200);
    return response.json();
  };

  const first = get();
  const concurrent = get();
  await vi.waitFor(() => expect(build).toHaveBeenCalledTimes(1));
  finish({ profileId: profile.id, city: profile.city, timeZone: profile.timeZone,
    locale: 'en', localDate: '2026-12-05', feed: null });
  expect(await first).toEqual(await concurrent);
  expect(await get()).toEqual(await first);
  expect(build).toHaveBeenCalledTimes(1);

  profile.birth_instant = new Date('1999-01-20T12:00:00+05:30');
  profile.timePrecision = 'unknown';
  await get();
  await get('?lang=kn');
  await get('?date=2026-12-05');
  await get('?date=2026-12-04');
  expect(build).toHaveBeenCalledTimes(5);

  vi.setSystemTime(new Date('2026-12-05T18:30:00Z'));
  await get();
  await get('?date=2026-12-05');
  expect(build).toHaveBeenCalledTimes(7);
});
