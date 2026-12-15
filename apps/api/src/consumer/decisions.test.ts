import { randomBytes } from 'node:crypto';
import type { Pool } from 'pg';
import { expect, it, vi } from 'vitest';
import { decisionsPremiumCatalogue } from '@bhava360/i18n';
import { buildDecisions } from './decisions';
import { consumer } from './api';
import { FixtureMailbox } from './otp';

const asha = { id: 'asha', birthInstantUtc: '1999-01-20T08:30:00Z', timeZone: 'Asia/Kolkata' };
const ravi = { id: 'ravi', birthInstantUtc: '1985-08-03T08:40:00Z', timeZone: 'Asia/Kolkata' };
const entries = ['9000000001', '9000000002', '9000000003'];

it('gates draft recipes and the numerology module before calculating', () => {
  const body = { profileId: asha.id, kind: 'mobile', entries };
  expect(buildDecisions(asha, true, 'production', body)).toEqual({ profileId: asha.id, feed: { access: 'review' } });
  expect(buildDecisions(asha, false, 'test', body)).toEqual({ profileId: asha.id, feed: { access: 'off' } });
  expect(buildDecisions(asha, true, 'test')).toEqual({ profileId: asha.id, feed: { access: 'enabled' } });
});

it('compares up to three entries against the current profile without returning raw inputs', () => {
  const compare = (profile: typeof asha) =>
    buildDecisions(profile, true, 'test', { profileId: profile.id, kind: 'mobile', entries });
  const first = compare(asha);
  const second = compare(ravi);
  expect(first.results).toHaveLength(3);
  expect(first.results).not.toEqual(second.results);
  for (const result of first.results ?? []) {
    expect('reasons' in result && new Set(result.reasons).size).toBeGreaterThanOrEqual(3);
  }
  for (const value of entries) expect(JSON.stringify(first)).not.toContain(value);
});

it('uses the same registration suffix for both input forms and withholds a zero-root verdict', () => {
  const result = buildDecisions(asha, true, 'test', {
    profileId: asha.id, kind: 'vehicle', entries: ['0048', 'KA 05 MN 0048', '0000'],
  });
  expect(result.results?.[0]).toEqual(result.results?.[1]);
  expect(result.results?.[2]).toEqual({ message: decisionsPremiumCatalogue('en').dpLimited });
});

it('rejects invalid inputs, overlong comparisons and stale profile submissions', () => {
  for (const body of [
    { profileId: asha.id, kind: 'mobile', entries: ['0048'] },
    { profileId: asha.id, kind: 'vehicle', entries: ['KA 05 MN 0048?'] },
    { profileId: asha.id, kind: 'mobile', entries: [...entries, '9000000004'] },
    { profileId: ravi.id, kind: 'mobile', entries },
  ]) expect(() => buildDecisions(asha, true, 'test', body)).toThrow('invalid');
});


it.each(['en', 'kn', 'hi'] as const)('returns plain localized reasons in %s', locale => {
  const response = buildDecisions(asha, true, 'test', { profileId: asha.id, kind: 'mobile', entries }, locale);
  const first = response.results?.[0];
  expect(first && 'reasons' in first && first.reasons).toContain(decisionsPremiumCatalogue(locale).dpRepeat);
});


it('routes private comparisons through the session profile and bypasses AI', async () => {
  const apiOrigin = 'https://api.example.test';
  const webOrigin = 'https://consumer.example.test';
  const settings = {
    apiOrigin, webOrigin, environment: 'test',
    secret: randomBytes(32).toString('hex'), delivery: new FixtureMailbox(),
  };
  const token = randomBytes(32).toString('base64url');
  const query = vi.fn(async (sql: string) => {
    if (sql.startsWith('UPDATE sessions s SET expires_at')) return { rowCount: 1 };
    if (sql.includes('FROM users u JOIN sessions')) {
      return { rows: [{ active_profile_id: asha.id, user_id: 'fixture', locale: 'en' }] };
    }
    if (sql.includes('FROM profiles p JOIN places')) {
      return { rows: [{ id: asha.id, birth_instant: new Date(asha.birthInstantUtc), timeZone: asha.timeZone }] };
    }
    if (sql.includes('FROM feature_flags')) return { rows: [{ key: 'module.numerology', value: true }] };
    if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [] };
    throw new Error('Unexpected database operation');
  });
  const pool = { query, connect: async () => ({ query, release() {} }) } as unknown as Pool;
  const call = (method: string, signedIn: boolean) => consumer(new Request(apiOrigin + '/consumer/decisions?lang=hi', {
    method, headers: {
      host: new URL(apiOrigin).host,
      origin: webOrigin,
      ...(signedIn ? { cookie: '__Host-bhava-consumer=' + token } : {}),
    },
    ...(method === 'POST' && { body: JSON.stringify({ profileId: asha.id, kind: 'mobile', entries }) }),
  }), pool, settings);
  expect((await call('GET', false)).status).toBe(401);
  const access = await call('GET', true);
  expect(await access.json()).toEqual({ profileId: asha.id, feed: { access: 'enabled' } });
  const response = await call('POST', true);
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(await response.json()).toEqual(buildDecisions(asha, true, 'test', { profileId: asha.id, kind: 'mobile', entries }, 'hi'));
});

it('routes name decisions through the session without exposing calculation evidence', async () => {
  const apiOrigin = 'https://api.example.test';
  const webOrigin = 'https://consumer.example.test';
  const token = randomBytes(32).toString('base64url');
  const query = vi.fn(async (sql: string) => {
    if (sql.startsWith('UPDATE sessions s SET expires_at')) return { rowCount: 1 };
    if (sql.includes('FROM users u JOIN sessions')) {
      return { rows: [{ active_profile_id: asha.id, user_id: 'fixture', locale: 'en' }] };
    }
    if (sql.includes('FROM profiles p JOIN places')) {
      return { rows: [{ id: asha.id, birth_instant: new Date(asha.birthInstantUtc), birthZone: asha.timeZone,
        timePrecision: 'unknown', latitude: 12.9716, longitude: 77.5946 }] };
    }
    if (sql.includes('FROM feature_flags')) return { rows: [{ key: 'module.vedic', value: true }] };
    if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [] };
    throw new Error('Unexpected database operation');
  });
  const pool = { query, connect: async () => ({ query, release() {} }) } as unknown as Pool;
  const response = await consumer(new Request(apiOrigin + '/consumer/decisions?lang=hi', {
    method: 'POST',
    headers: { host: new URL(apiOrigin).host, origin: webOrigin, cookie: '__Host-bhava-consumer=' + token },
    body: JSON.stringify({ profileId: asha.id, kind: 'name', nameType: 'business', name: 'Asha' }),
  }), pool, { apiOrigin, webOrigin, environment: 'test', secret: randomBytes(32).toString('hex'), delivery: new FixtureMailbox() });
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  const data = await response.json();
  expect(data).toMatchObject({ profileId: asha.id, result: { needsBirthTime: true, origin: { house: null } } });
  expect(data.result).not.toHaveProperty('ruleIds');
});
