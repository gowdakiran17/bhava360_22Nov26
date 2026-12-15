import type { PhrasingPort } from '@bhava360/ai';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer, type AddressInfo } from 'node:net';
import { Pool } from 'pg';
import EmbeddedPostgres from 'embedded-postgres';
import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import { resolveBirth } from '@bhava360/core';
import { createSwissEphemeris } from '@bhava360/ephemeris-swiss';
import { createVedicEngine } from '@bhava360/engine-vedic';
import type { BabyNamesDTO } from './baby-names';
import { buildNewClothes, type NewClothesDTO } from './new-clothes';
import type { PanchangDTO } from './panchang';
import { buildDasha, type DashaDTO } from './dasha';
import { buildTransits, type TransitsDTO } from './transits';
import type { ReportsHubDTO, YearAheadDTO } from './reports';
import type { DatesDTO } from './dates';
import type { FestivalsDTO } from './festivals';
import { run } from '../../../../packages/db/src/local';
import { consumer } from './api';
import { resolvePlace } from './places';
import { FixtureMailbox, tokenHash } from './otp';

const origin = 'https://consumer.example.test';
const address = 'asha@example.test';
const mailbox = new FixtureMailbox();
const settings = {
  environment: 'test',
  secret: randomBytes(32).toString('hex'),
  webOrigin: origin,
  apiOrigin: 'https://api.example.test',
  delivery: mailbox,
};
let server: EmbeddedPostgres;
let pool: Pool;
// pg-pool can finish end() before the underlying sockets emit their end events.
const closedConnections: Promise<void>[] = [];
let cookie = '';
async function call(
  path: string,
  method = 'GET',
  body?: object,
  session = cookie,
  env = 'test',
  browserOrigin = origin,
  ip = '127.0.0.1',
  phrasingPort?: PhrasingPort,
) {
  return consumer(
    new Request(settings.apiOrigin + '/consumer/' + path, {
      method,
      headers: {
        host: new URL(settings.apiOrigin).host,
        origin: browserOrigin,
        cookie: session,
      },
      body: body ? JSON.stringify(body) : undefined,
    }),
    pool,
    { ...settings, environment: env },
    ip,
    phrasingPort,
  );
}
const send = (channel = 'email', identifier = address) =>
  call('otp/request', 'POST', { channel, identifier });
const verify = (code: string, channel = 'email', identifier = address) =>
  call('otp/verify', 'POST', { channel, identifier, code, locale: 'kn' });
async function login(channel: 'email' | 'phone', identifier: string) {
  const request = await send(channel, identifier);
  expect(request.status).toBe(202);
  expect(request.headers.get('cache-control')).toBe('no-store');
  const { test_code: code } = await request.json();
  expect(code).toMatch(/^\d{6}$/);
  expect(mailbox.read(channel, identifier) === code).toBe(true);
  expect(
    [...request.headers].some(
      ([name, value]) => name === 'test_code' || value.includes(code),
    ),
  ).toBe(false);
  const response = await verify(code, channel, identifier);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ authenticated: true });
  const header = response.headers.get('set-cookie')!;
  expect(header).toContain('HttpOnly; Secure; SameSite=Strict');
  return header.split(';')[0];
}
beforeAll(async () => {
  const socket = createServer();
  await new Promise<void>((r) => socket.listen(0, '127.0.0.1', r));
  const port = (socket.address() as AddressInfo).port;
  await new Promise<void>((r) => socket.close(() => r()));
  const directory = await mkdtemp(join(tmpdir(), 'bhava-auth-'));
  const password = randomBytes(24).toString('hex');
  server = new EmbeddedPostgres({
    databaseDir: directory,
    user: 'postgres',
    password,
    port,
    persistent: false,
    postgresFlags: ['-c', 'listen_addresses=127.0.0.1', '-k', directory],
    autoRehydrateSymlinks: true,
    onLog: () => {},
  });
  await server.initialise();
  await server.start();
  const url = `postgres://postgres:${password}@127.0.0.1:${port}/postgres`;
  await run('up', url);
  await run('seed', url, 'test');
  pool = new Pool({ connectionString: url });
  pool.on('connect', (client) => {
    closedConnections.push(
      new Promise((resolve) => client.once('end', resolve)),
    );
  });
}, 30000);
afterAll(async () => {
  await pool?.end();
  await Promise.all(closedConnections);
  await server?.stop();
});

it.each([
  ['GET', 'api.example.test', origin, 200],
  ['GET', 'api.example.test', null, 200],
  ['GET', 'consumer.example.test', origin, 403],
  ['GET', 'api.example.test', 'https://other.example.test', 403],
  ['POST', 'api.example.test', null, 403],
  ['POST', 'api.example.test', 'https://other.example.test', 403],
] as const)(
  'checks %s Host %s and Origin %s before routing',
  async (method, host, browserOrigin, status) => {
    const headers = new Headers({ host });
    if (browserOrigin !== null) headers.set('origin', browserOrigin);
    const response = await consumer(
      new Request(settings.apiOrigin + '/consumer/flags', { method, headers }),
      pool,
      settings,
    );
    expect(response.status).toBe(status);
  },
);

it('rejects production dummy delivery and verification, even with a valid test challenge', async () => {
  expect(
    (
      await call(
        'otp/request',
        'POST',
        { channel: 'email', identifier: address },
        '',
        'production',
      )
    ).status,
  ).toBe(503);
  expect((await send()).status).toBe(202);
  const code = mailbox.read('email', address)!;
  expect(
    (
      await call(
        'otp/verify',
        'POST',
        { channel: 'email', identifier: address, code },
        '',
        'production',
      )
    ).status,
  ).toBe(503);
  expect((await verify(code)).status).toBe(200);
  expect((await verify(code)).status).toBe(401);
});
it('enforces resend delay, hash rotation, expiry and five attempts', async () => {
  const email = 'ravi@example.test';
  await send('email', email);
  const throttled = await send('email', email);
  expect(throttled.status).toBe(429);
  const seconds = Number(throttled.headers.get('retry-after'));
  expect(seconds).toBeGreaterThan(0);
  expect(seconds).toBeLessThanOrEqual(30);
  expect(await throttled.json()).toMatchObject({ retry_after_seconds: seconds });
  const before = (
    await pool.query(
      'SELECT code_hash FROM otp_challenges ORDER BY created_at DESC LIMIT 1',
    )
  ).rows[0].code_hash;
  await pool.query(
    "UPDATE otp_challenges SET created_at=created_at-interval '31 seconds'",
  );
  expect((await send('email', email)).status).toBe(202);
  const after = (
    await pool.query(
      'SELECT code_hash FROM otp_challenges ORDER BY created_at DESC LIMIT 1',
    )
  ).rows[0].code_hash;
  expect(after).not.toEqual(before);
  const code = mailbox.read('email', email)!;
  const wrong = code === '000000' ? '111111' : '000000';
  for (const remaining of [4, 3, 2, 1]) {
    const response = await verify(wrong, 'email', email);
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: 'invalidCode', remaining });
  }
  expect((await verify(wrong, 'email', email)).status).toBe(429);
  expect((await verify(code, 'email', email)).status).toBe(429);
  await pool.query(
    "UPDATE otp_challenges SET created_at=created_at-interval '31 seconds'",
  );
  expect((await send('email', email)).status).toBe(429);
  await pool.query('UPDATE otp_challenges SET expires_at=now() WHERE consumed_at IS NULL');
  expect((await send('email', email)).status).toBe(202);
  await pool.query('UPDATE otp_challenges SET expires_at=now() WHERE consumed_at IS NULL');
  expect(
    (await verify(mailbox.read('email', email)!, 'email', email)).status,
  ).toBe(401);
});
it('limits both operations by identifier and by IP', async () => {
  for (const [action, maximum, ipMaximum] of [
    ['request', 6, 30],
    ['verify', 20, 60],
  ] as const) {
    await pool.query('DELETE FROM otp_rate_limits');
    const body = {
      channel: 'email',
      identifier: 'dev@example.test',
      code: '000000',
    };
    for (let i = 0; i < maximum; i++) await call('otp/' + action, 'POST', body);
    expect((await call('otp/' + action, 'POST', body)).status).toBe(429);
    await pool.query('DELETE FROM otp_rate_limits');
    for (let i = 0; i < ipMaximum; i++)
      await call('otp/' + action, 'POST', {
        ...body,
        identifier: 'dev+' + i + '@example.test',
      });
    expect((await call('otp/' + action, 'POST', body)).status).toBe(429);
  }
  await pool.query('DELETE FROM otp_rate_limits');
  // Advance the fixture challenges beyond the lock created by this rate-limit test.
  await pool.query('UPDATE otp_challenges SET expires_at=now() WHERE attempts>=5 AND consumed_at IS NULL');
});
it('persists scoped sessions, profiles and consent decisions', async () => {
  cookie = await login('phone', '+919000000001');
  expect(
    (
      await call(
        'session',
        'GET',
        undefined,
        cookie,
        'test',
        'https://staff.example.test',
      )
    ).status,
  ).toBe(403);
  const existing = await (await call('profiles')).json();
  const places = async (q: string) =>
    (await (await call('places?q=' + q)).json())[0];
  expect((await places('Mysore')).id).toBe((await places('Mysuru')).id);
  expect((await places('Bangalore')).id).toBe((await places('Bengaluru')).id);
  const consent = {
    adult: true,
    terms: true,
    birthDetails: true,
    analytics: false,
    consent_version: 'fixture-v1',
  };
  expect(
    (await call('consents', 'POST', { ...consent, terms: false })).status,
  ).toBe(400);
  const records = await (await call('consents', 'POST', consent)).json();
  expect(records).toHaveLength(4);
  expect(records[0]).toMatchObject({
    version: 'fixture-v1',
    recorded_at: expect.any(String),
  });
  const asha = {
    display_name: 'Asha',
    relation: 'self',
    local_date: '1999-01-20',
    local_time: '14:00',
    time_precision: 'known',
    place_id: (await places('Bengaluru')).id,
  };
  const created = await (await call('profiles', 'POST', asha)).json();
  expect(created.birth_instant).toBe('1999-01-20T08:30:00.000Z');
  const updated = await (
    await call('profiles/' + created.id, 'PATCH', {
      time_precision: 'approximate',
    })
  ).json();
  expect(updated.birth_instant).toBe(created.birth_instant);
  expect(updated.time_precision).toBe('approximate');
  await call('profiles/' + created.id + '/switch', 'POST');
  expect(await (await call('session')).json()).toEqual({
    locale: 'kn',
    active_profile_id: created.id,
  });
  const dev = {
    display_name: 'Dev',
    relation: 'adult',
    adult_permission: true,
    local_date: '1995-01-05',
    time_precision: 'unknown',
    place_id: (await places('Chennai')).id,
  };
  expect(
    (await call('profiles', 'POST', { ...dev, adult_permission: false }))
      .status,
  ).toBe(400);
  const concurrent = await Promise.all([
    call('profiles', 'POST', dev),
    call('profiles', 'POST', dev),
  ]);
  expect(concurrent.map((r) => r.status).sort()).toEqual([200, 409]);
  expect(await concurrent.find((r) => r.ok)!.json()).toMatchObject({
    local_time: '12:00:00',
    birth_instant: '1995-01-05T06:30:00.000Z',
  });
  await call('profiles/' + created.id, 'DELETE');
  expect((await (await call('session')).json()).active_profile_id).toBeNull();
  expect((await call('profiles/' + created.id)).status).toBe(404);
  const other = await login('email', 'meera@example.test');
  expect(
    (await call('profiles/' + existing[0].id, 'DELETE', undefined, other))
      .status,
  ).toBe(404);
  await pool.query(
    "UPDATE otp_challenges SET created_at=created_at-interval '31 seconds'",
  );
  const second = await login('email', address);
  const sessions = async (auth: string) => (await call('sessions', 'GET', undefined, auth)).json();
  const before = await sessions(second);
  expect(before[0]).toEqual({ current: true, expires: expect.any(String) });
  expect(before.slice(1)).toContainEqual({ current: false, expires: expect.any(String) });
  expect(await sessions(other)).toEqual([{ current: true, expires: expect.any(String) }]);
  const preferences = 'notification-preferences';
  expect((await call(preferences, 'POST', { channel: 'analytics', enabled: true })).status).toBe(400);
  expect((await call(preferences, 'POST', { channel: 'morning', enabled: 'yes' })).status).toBe(400);
  expect((await call(preferences, 'POST', { channel: 'morning', enabled: true })).status).toBe(200);
  expect(await (await call(preferences, 'GET', undefined, second)).json()).toEqual({
    morning: true, reminders: false, rahu: false, festivals: false,
  });
  expect((await (await call(preferences, 'GET', undefined, other)).json()).morning).toBe(false);
  const ticket = (message: string, topic = 'chart') => call('support', 'POST', { topic, message }, other);
  expect((await ticket('  ')).status).toBe(400);
  expect((await ticket('x'.repeat(2001))).status).toBe(400);
  expect((await ticket('Help', 'ask-useful')).status).toBe(400);
  for (let i = 0; i < 5; i++) expect(await (await ticket(' Chart help ')).json()).toEqual({ received: true });
  expect((await ticket('Help')).status).toBe(429);
  expect((await pool.query("SELECT body FROM feedback WHERE category='support-chart'")).rows)
    .toEqual(Array(5).fill({ body: 'Chart help' }));
  await call('logout', 'POST', {}, cookie);
  expect((await call('session')).status).toBe(401);
  expect((await call('session', 'GET', undefined, second)).status).toBe(200);
  expect(await sessions(second)).toHaveLength(before.length - 1);
  await call('logout-all', 'POST', {}, second);
  expect((await call('session', 'GET', undefined, second)).status).toBe(401);
  expect((await call('session', 'GET', undefined, other)).status).toBe(200);
  expect(
    (
      await pool.query(
        "SELECT value FROM feature_flags WHERE key='module.numerology'",
      )
    ).rows,
  ).toEqual(Array(3).fill({ value: false }));
});
it('delivers development codes only to the exact seeded accounts', async () => {
  for (const identifier of ['kabir@example.test', 'owner@example.test']) {
    const result = await call(
      'otp/request',
      'POST',
      { channel: 'email', identifier },
      '',
      'development',
    );
    expect(result.status).toBe(202);
  }
  expect(mailbox.read('email', 'owner@example.test')).toBeUndefined();
  const result = await call(
    'otp/verify',
    'POST',
    {
      channel: 'email',
      identifier: 'kabir@example.test',
      code: mailbox.read('email', 'kabir@example.test'),
    },
    '',
    'development',
  );
  expect(result.status).toBe(200);
});
it('requires a choice for repeated wall time and rejects a skipped time', () => {
  const zone = 'America/New_York';
  expect(() => resolveBirth('2020-11-01', '01:30', zone)).toThrow('chooseTime');
  expect(resolveBirth('2020-11-01', '01:30', zone, 'earlier')).toBe(
    '2020-11-01T05:30:00Z',
  );
  expect(resolveBirth('2020-11-01', '01:30', zone, 'later')).toBe(
    '2020-11-01T06:30:00Z',
  );
  expect(() => resolveBirth('2020-03-08', '02:30', zone)).toThrow();
});

it('requires an owned active profile, validates the civil date and honors the Vedic flag', async () => {
  const route = 'home?period=today&date=2027-01-08';
  expect((await call(route, 'GET', undefined, '')).status).toBe(401);
  const auth = await login('email', 'dev@example.test');
  const get = (path: string, env = 'test') =>
    call(path, 'GET', undefined, auth, env);
  expect((await get(route)).status).toBe(409);
  expect((await get('planner')).status).toBe(409);
  const [profile] = await (await get('profiles')).json();
  await call('profiles/' + profile.id + '/switch', 'POST', {}, auth);
  expect((await get('home?period=year')).status).toBe(400);
  expect((await get('home?period=today&date=2027-02-30')).status).toBe(400);
  expect((await get(route, 'production')).status).toBe(401); // Sessions are environment-bound.
  const result = await get(route);
  expect(result.status).toBe(200);
  expect(result.headers.get('cache-control')).toBe('no-store');
  expect(await result.json()).toMatchObject({
    localDate: '2027-01-08',
    profileId: profile.id,
    city: expect.any(String),
    feed: { headline: expect.any(String) },
  });
  const requests: {
    sentences: string[];
    tone?: string;
    areaLabels: string[];
  }[] = [];
  const port: PhrasingPort = {
    async phrase(input) {
      const payload = JSON.parse(input);
      requests.push(payload);
      return { text: payload.sentences.join(' '), attribution: '✦ AI' };
    },
  };
  const fixtureHome = () =>
    call(route, 'GET', undefined, auth, 'test', origin, '127.0.0.1', port);
  const grant = (ai: boolean) =>
    call(
      'consents',
      'POST',
      {
        adult: true,
        terms: true,
        birthDetails: true,
        consent_version: 'fixture-v1',
        ai,
      },
      auth,
    );
  await grant(false);
  expect((await (await fixtureHome()).json()).feed.aiLine).toBeNull();
  expect(requests).toHaveLength(0);
  await grant(true);
  const granted = await (await fixtureHome()).json();
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.length).toBeLessThanOrEqual(4);
  for (const payload of requests)
    expect(Object.keys(payload).sort()).toEqual([
      'areaLabels',
      'firstName',
      'sentences',
      'tone',
    ]);
  for (const [i, area] of granted.feed.areas
    .filter((a: { text: string | null }) => a.text)
    .entries()) {
    expect(requests[i].tone).toBe(area.tone);
    expect(requests[i].areaLabels).toHaveLength(1);
  }
  const count = requests.length;
  await grant(false);
  expect((await (await fixtureHome()).json()).feed.aiLine).toBeNull();
  expect(requests).toHaveLength(count);
  const planner = 'planner?date=2026-12-03';
  expect((await call(planner, 'GET', undefined, '')).status).toBe(401);
  const plannerDates = 'planner-dates?activity=plannerVehicle&date=2026-12-03';
  expect((await call(plannerDates, 'GET', undefined, '')).status).toBe(401);
  expect((await call(plannerDates + '&from=2027-01-01', 'GET', undefined, auth)).status).toBe(400);
  expect((await get('planner?date=2026-12-32')).status).toBe(400);
  async function plannerFor(name: string, city: string, date: string, time: string, id?: string) {
    const [place] = await (await get('places?q=' + city)).json();
    const added = await call(id ? 'profiles/' + id : 'profiles', id ? 'PATCH' : 'POST', {
      display_name: name, relation: 'other', adult_permission: true,
      local_date: date, local_time: time, time_precision: 'known', place_id: place.id,
    }, auth);
    expect(added.status).toBe(200);
    const selected = await added.json();
    expect((await call('profiles/' + selected.id + '/switch', 'POST', {}, auth)).ok).toBe(true);
    const response = await call(planner, 'GET', undefined, auth, 'test', origin, '127.0.0.1', port);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const result = await response.json();
    expect(result).toMatchObject({
      profileId: selected.id, timeZone: 'Asia/Kolkata', localDate: '2026-12-03',
      feed: { aiLine: null },
    });
    expect(JSON.stringify(result)).not.toMatch(/ruleIds|convention|evidence|birthInstant|ranked|score|chartId|bestMonths/);
    return result;
  }
  const ashaPlanner = await plannerFor('Asha', 'Bengaluru', '1999-01-20', '14:00', profile.id);
  const raviPlanner = await plannerFor('Ravi', 'Mysuru', '1985-08-03', '14:10');
  expect(ashaPlanner.city).not.toBe(raviPlanner.city);
  expect(ashaPlanner.feed.times).not.toEqual(raviPlanner.feed.times);
  expect(ashaPlanner.feed.days).not.toEqual(raviPlanner.feed.days);
  expect(requests).toHaveLength(count);
  await pool.query(
    "UPDATE feature_flags SET value='false' WHERE key='module.vedic' AND environment='development'",
  );
  expect((await (await get(route)).json()).feed).toBeNull();
  expect((await (await get(planner)).json()).feed).toBeNull();
  expect(await (await get(plannerDates)).json()).toMatchObject({ picks: [], next: null });
}, 60000);

it('returns an in-app fixture code for test email and phone without logging it', async () => {
  await pool.query(
    "UPDATE otp_challenges SET created_at=created_at-interval '31 seconds'",
  );
  const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map(
    (method) => vi.spyOn(console, method),
  );
  try {
    for (const [channel, identifier] of [
      ['email', address],
      ['phone', '9000000001'],
    ] as const) {
      const first = await send(channel, identifier);
      expect(first.status).toBe(202);
      const { test_code: code } = await first.json();
      expect(code).toMatch(/^\d{6}$/);
      expect(
        [...first.headers].some(
          ([name, value]) => name === 'test_code' || value.includes(code),
        ),
      ).toBe(false);
      expect(
        spies.some((spy) =>
          spy.mock.calls.some((args) => JSON.stringify(args).includes(code)),
        ),
      ).toBe(false);

      const resend = await send(channel, identifier);
      expect(resend.status).toBe(429);
      expect(await resend.json()).not.toHaveProperty('test_code');
      expect((await verify(code, channel, identifier)).status).toBe(200);
    }
  } finally {
    spies.forEach((spy) => spy.mockRestore());
  }
});

it.each([
  ['test', 'email', 'unknown@example.test', 202],
  ['test', 'phone', '9000000009', 202],
  ['development', 'email', 'meera@example.test', 202],
  ['production', 'email', address, 503],
  ['staging', 'email', address, 503],
  ['', 'email', address, 503],
] as const)(
  'omits the code for %s %s %s',
  async (environment, channel, identifier, status) => {
    if (environment === 'development') {
      await pool.query(
        "UPDATE otp_challenges SET created_at=created_at-interval '31 seconds'",
      );
    }
    const response = await call(
      'otp/request',
      'POST',
      { channel, identifier },
      '',
      environment,
    );
    expect(response.status).toBe(status);
    expect(response.headers.has('test_code')).toBe(false);
    const body = await response.text();
    if (status === 202) expect(body).toBe('{"accepted":true}');
    else expect(JSON.parse(body)).not.toHaveProperty('test_code');
  },
);

it('projects local Panchang data for each selected profile and matches the engine', async () => {
  const date = '2026-12-03';
  const route = 'panchang?date=' + date;
  expect((await call(route, 'GET', undefined, '')).status).toBe(401);
  const auth = await login('email', 'asha@example.test');
  const get = (path: string) => call(path, 'GET', undefined, auth);
  expect((await get(route)).status).toBe(409);
  await call('session', 'PATCH', { locale: 'en' }, auth);
  const profiles = await (await get('profiles')).json();
  const asha = profiles.find((row: { display_name: string }) => row.display_name === 'Asha');
  const engine = createVedicEngine(await createSwissEphemeris());
  const results: PanchangDTO[] = [];
  for (const [name, city, local_date, local_time] of [
    ['Asha', 'Bengaluru', '1999-01-20', '14:00'],
    ['Ravi', 'Mysuru', '1985-08-03', '14:10'],
  ]) {
    const [place] = await (await get('places?q=' + city)).json();
    const body = { display_name: name, local_date, local_time, place_id: place.id,
      time_precision: 'known', relation: name === 'Asha' ? 'self' : 'family', adult_permission: true };
    const saved = name === 'Asha' && asha
      ? await call('profiles/' + asha.id, 'PATCH', body, auth)
      : await call('profiles', 'POST', body, auth);
    expect(saved.ok).toBe(true);
    const profile = await saved.json();
    expect((await call('profiles/' + profile.id + '/switch', 'POST', {}, auth)).status).toBe(200);
    if (name === 'Asha') {
      expect(await (await get(route)).json()).toMatchObject({ feed: null });
      await pool.query(
        "UPDATE feature_flags SET value='true' WHERE key='module.vedic' AND environment='development'",
      );
    }
    const response = await get(route);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const data: PanchangDTO = await response.json();
    results.push(data);
    const expected = engine.computePanchang({
      instantUtc: resolveBirth(date, '12:00', place.iana_zone),
      latitude: Number(place.latitude), longitude: Number(place.longitude), timeZone: place.iana_zone,
    });
    expect(data).toMatchObject({ profileId: profile.id, city, timeZone: place.iana_zone, localDate: date });
    expect(data.feed).toMatchObject({
      tithi: { startUtc: expected.tithi.startUtc, endUtc: expected.tithi.endUtc },
      nakshatra: { startUtc: expected.nakshatra.startUtc, endUtc: expected.nakshatra.endUtc },
      yoga: { startUtc: expected.yoga.startUtc, endUtc: expected.yoga.endUtc },
      karana: { startUtc: expected.karana.startUtc, endUtc: expected.karana.endUtc },
      paksha: expected.tithi.paksha, sunriseUtc: expected.sunriseUtc, sunsetUtc: expected.sunsetUtc,
      moonriseUtc: expected.moonriseUtc, moonsetUtc: expected.moonsetUtc,
      windows: { hora: expected.windows?.hora, choghadiya: expected.windows?.choghadiya,
        brahma: expected.windows?.brahma, abhijit: expected.windows?.abhijit,
        rahu: expected.windows?.rahuKaal, yamaganda: expected.windows?.yamaganda, gulika: expected.windows?.gulika },
      festivals: expected.festivals.map(({ id, date, startUtc }) => ({ id, date, startUtc })),
      aiLine: null,
    });
    expect(data.feed).not.toHaveProperty('convention');
  }
  expect(results[0].feed?.sunriseUtc).not.toBe(results[1].feed?.sunriseUtc);
  expect(results[0].feed?.sunsetUtc).not.toBe(results[1].feed?.sunsetUtc);
  expect(results[0].feed?.windows?.abhijit).not.toEqual(results[1].feed?.windows?.abhijit);
  expect((await get('panchang?date=2026-02-30')).status).toBe(400);
});

it('serves live Baby names for the session-owned active child without sending names to AI', async () => {
  const route = 'baby-names';
  expect((await call(route, 'GET', undefined, '')).status).toBe(401);
  await pool.query("UPDATE otp_challenges SET created_at=created_at-interval '31 seconds'");
  const auth = await login('email', 'meera@example.test');
  const get = (path: string, port?: PhrasingPort) =>
    call(path, 'GET', undefined, auth, 'test', origin, '127.0.0.1', port);
  expect((await get(route)).status).toBe(409);
  const [self] = await (await get('profiles')).json();
  const switchTo = (id: string) => call('profiles/' + id + '/switch', 'POST', {}, auth);
  expect((await switchTo(self.id)).status).toBe(200);
  expect((await get(route)).status).toBe(409);
  const foreign = (await pool.query(
    "SELECT id FROM profiles WHERE display_name='Ravi' AND id<>$1 LIMIT 1", [self.id],
  )).rows[0];
  expect((await get(route + '?profile=' + foreign.id)).status).toBe(404);
  expect((await call('session', 'PATCH', { locale: 'en' }, auth)).status).toBe(200);

  const phrase = vi.fn<PhrasingPort['phrase']>(async (input) => ({
    text: JSON.parse(input).sentences.join(' '), attribution: '✦ AI',
  }));
  const port = { phrase };
  const flagSQL = "UPDATE feature_flags SET value=to_jsonb($1::boolean) WHERE key='module.vedic' AND environment='development'";
  const previousFlag = (await pool.query(
    "SELECT value FROM feature_flags WHERE key='module.vedic' AND environment='development'",
  )).rows[0].value;
  await pool.query(flagSQL, [true]);
  const [place] = await (await get('places?q=Delhi')).json();
  const oneOff = { local_date: '2001-12-21', place_id: place.id, permission: true };
  const before = await (await get('profiles')).json();
  const preview = await call(route, 'POST', oneOff, auth, 'test', origin, '127.0.0.1', port);
  expect(preview.status).toBe(200);
  expect(preview.headers.get('cache-control')).toBe('no-store');
  const result = await preview.json();
  expect(Object.keys(result)).toEqual(['feed']);
  expect(result.feed.dueStars.length).toBeGreaterThan(0);
  const [village] = await (await get('places?q=Nandagudi')).json();
  const villagePreview = await call(route, 'POST', {
    local_date: oneOff.local_date, permission: true, ...village.selection,
  }, auth);
  expect(villagePreview.status).toBe(200);
  expect((await pool.query('SELECT id FROM places WHERE id=$1', [village.id])).rowCount).toBe(0);
  expect(await (await get('profiles')).json()).toEqual(before);
  expect((await call(route, 'POST', { ...oneOff, permission: false }, auth)).status).toBe(400);
  expect((await call(route, 'POST', oneOff, '')).status).toBe(401);
  expect(phrase).not.toHaveBeenCalled();
  const outputs: BabyNamesDTO[] = [];
  const engine = createVedicEngine(await createSwissEphemeris());
  for (const [name, city, local_date, local_time, timePrecision] of [
    ['Kabir', 'Mumbai', '1978-06-09', '07:15', 'known'],
    ['Dev', 'Chennai', '1995-01-05', '12:00', 'unknown'],
  ] as const) {
    const [place] = await (await get('places?q=' + city)).json();
    const saved = await call('profiles', 'POST', {
      display_name: name, local_date, local_time, place_id: place.id,
      time_precision: timePrecision, relation: 'child',
    }, auth);
    expect(saved.status).toBe(200);
    const { id } = await saved.json();
    expect((await get(route + '?profile=' + id)).status).toBe(404);
    expect((await switchTo(id)).status).toBe(200);
    const query = route + '?profile=' + id;
    const response = await get(query + '&date=2026-12-03', port);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const dto: BabyNamesDTO = await response.json();
    const birthInstantUtc = resolveBirth(local_date, local_time, place.iana_zone);
    const { nakshatra, pada } = engine.computeFacts({
      birthInstantUtc, timeZone: place.iana_zone, timePrecision,
      latitude: Number(place.latitude), longitude: Number(place.longitude),
    }).grahas.moon;
    expect(dto).toMatchObject({
      profileId: id, name, city, timeZone: place.iana_zone, birthInstantUtc: new Date(birthInstantUtc).toISOString(),
      localDate: '2026-12-03', feed: { star: nakshatra.name, pada: timePrecision === 'known' ? pada : null, sounds: expect.any(Array) },
    });
    expect(await (await get(query + '&date=2026-02-30')).json()).toHaveProperty('error', 'invalid');
    expect(JSON.stringify(dto)).not.toMatch(/\b(?:unlucky|lucky|score)\b|rule_key|source|alternatives|longitude/i);
    const due = await (await get(query + '&due=2027-04-07')).json();
    expect(due.feed.dueStars.length).toBeGreaterThan(0);
    outputs.push(dto);
  }
  expect(outputs[0].feed?.star).not.toBe(outputs[1].feed?.star);
  expect(outputs[0].feed?.sounds).not.toEqual(outputs[1].feed?.sounds);
  expect(phrase).not.toHaveBeenCalled();
  expect((await get(route + '?profile=' + outputs[0].profileId)).status).toBe(404);
  expect((await call('consents', 'POST', {
    adult: true, terms: true, birthDetails: true, consent_version: 'fixture-v1', ai: true,
  }, auth)).status).toBe(200);
  await get(route + '?profile=' + outputs[1].profileId, port);
  const check = (id: string, cookie = auth) =>
    call(route + '/check?profile=' + id, 'POST', { name: 'Satya', pada: 2 },
      cookie, 'test', origin, '127.0.0.1', port);
  const stale = await check(outputs[0].profileId);
  expect(stale.status).toBe(404);
  expect(await stale.json()).toHaveProperty('error', 'namesCheckProfile');
  expect((await check(outputs[1].profileId, '')).status).toBe(401);
  const checked = await check(outputs[1].profileId);
  expect(checked.status).toBe(200);
  expect(checked.headers.get('cache-control')).toBe('no-store');
  const checkedName = await checked.json();
  const shatabhisha = 'Shatabhisha';
  const aquarius = { number: 11, rashi: 'Kumbha', name: 'Aquarius' };
  const padas = ['Go', 'Sa', 'Si', 'Su'].map((sound, index) => ({
    starId: 'vedic.nakshatras.shatabhisha', star: shatabhisha, pada: index + 1, sound, sign: aquarius,
  }));
  const jupiter = '3 is traditionally linked with Jupiter and can point to expression, learning and sharing what one knows.';
  expect(checkedName).toEqual({
    profileId: outputs[1].profileId,
    check: {
      sound: 'Sa', soundMatch: false, nameNumber: 3, lifePathNumber: 3, fitsNumerology: true,
      report: {
        vedic: {
          star: shatabhisha, lord: 'rahu', childPada: null, childSound: null, moonSign: aquarius,
          padas, namePada: padas[1], match: 'star', sameStar: true, sameMoonSign: true,
          soundAlike: true, timing: null, timeKnown: false,
        },
        numbers: {
          birthDate: '1995-01-05',
          expression: { letters: 'SATYA', weights: [1, 1, 2, 7, 1], total: 12, value: 3, steps: [12, 3] },
          vowels: { letters: 'AA', weights: [1, 1], total: 2, value: 2, steps: [2] },
          consonants: { letters: 'STY', weights: [1, 2, 7], total: 10, value: 1, steps: [10, 1] },
          lifePath: { value: 3, steps: [12, 3] }, birthday: { value: 5, steps: [5] },
          components: [[1], [5], [1995, 24, 6]],
          lifePathPairing: {
            tone: 'supportive', childRoot: 3, nameRoot: 3, childRuler: 'jupiter', nameRuler: 'jupiter',
          },
          birthdayPairing: {
            tone: 'care', childRoot: 5, nameRoot: 3, childRuler: 'mercury', nameRuler: 'jupiter',
          },
          chaldean: { total: 10, root: 1 },
          rulers: { 1: 'sun', 2: 'moon', 3: 'jupiter', 4: 'rahu', 5: 'mercury', 6: 'venus', 7: 'ketu', 8: 'saturn', 9: 'mars' },
          tables: {
            pythagorean: { 1: 'AJS', 2: 'BKT', 3: 'CLU', 4: 'DMV', 5: 'ENW', 6: 'FOX', 7: 'GPY', 8: 'HQZ', 9: 'IR' },
            chaldean: { 1: 'AIJQY', 2: 'BKR', 3: 'CGLS', 4: 'DMT', 5: 'EHNX', 6: 'UVW', 7: 'OZ', 8: 'FP' },
          },
        },
        spellings: [],
        pairingText: {
          supportive: '{a} and {b} are natural friends in this tradition, so this pairing can feel supportive.',
          steady: '{a} and {b} sit side by side without a strong pull either way, so this pairing can feel steady.',
          care: '{a} and {b} form a pairing to take care with in this tradition. Meaning and sound can matter more than the number.',
        },
        themes: {
          expression: jupiter, lifePath: jupiter,
          vowels: '2 is traditionally linked with the Moon and can point to cooperation, sensitivity and a listening, caring nature.',
          consonants: '1 is traditionally linked with the Sun and can point to initiative, independence and a wish to lead the way.',
        },
      },
    },
  });
  expect((await call('profiles/' + outputs[0].profileId, 'DELETE', undefined, auth)).ok).toBe(true);
  const [bengaluru] = await (await get('places?q=Bengaluru')).json();
  const child = await call('profiles', 'POST', {
    display_name: 'Asha', local_date: '1999-01-20', local_time: '14:00',
    place_id: bengaluru.id, time_precision: 'known', relation: 'child',
  }, auth);
  expect(child.status).toBe(200);
  const { id: asha } = await child.json();
  expect((await switchTo(asha)).status).toBe(200);
  const checkAsha = (name: string) => call(route + '/check?profile=' + asha, 'POST', { name },
    auth, 'test', origin, '127.0.0.1', port);
  const homith = await checkAsha('Homith');
  expect(homith.status).toBe(200);
  expect(await homith.json()).toMatchObject({
    profileId: asha, check: { nameNumber: 1, report: { vedic: { star: 'Shatabhisha' } } },
  });
  const unreadable = await checkAsha('ಹಿΩ');
  expect(unreadable.status).toBe(422);
  expect(await unreadable.json()).toMatchObject({ error: 'namesCheckUnreadable', character: 'Ω' });
  expect((await switchTo(outputs[1].profileId)).status).toBe(200);
  expect(phrase).not.toHaveBeenCalled();

  try {
    await pool.query(flagSQL, [false]);
    expect(await (await get(route + '?profile=' + outputs[1].profileId, port)).json()).toMatchObject({ feed: null });
    expect(phrase).not.toHaveBeenCalled();
  } finally {
    await pool.query(flagSQL, [previousFlag]);
    for (const profileId of [asha, outputs[1].profileId])
      expect((await call('profiles/' + profileId, 'DELETE', undefined, auth)).ok).toBe(true);
    expect((await call('consents', 'POST', {
      adult: true, terms: true, birthDetails: true, consent_version: 'fixture-v1', ai: false,
    }, auth)).ok).toBe(true);
  }
}, 30000);

it('records optional consent without creating required rows and validates both update forms', async () => {
  const { rows: [user] } = await pool.query('INSERT INTO users DEFAULT VALUES RETURNING id');
  const token = randomBytes(32).toString('base64url');
  const auth = '__Host-bhava-consumer=' + token;
  const version = 'ask-ai-v1';
  const save = (values: object) =>
    call('consents', 'POST', { consent_version: version, ...values }, auth);

  try {
    await pool.query(
      "INSERT INTO sessions(user_id,token_hash,expires_at) VALUES ($1,$2,now()+interval '1 day')",
      [user.id, tokenHash(settings, token)],
    );
    expect(await (await call('consents', 'GET', undefined, auth)).json()).toEqual([]);

    const response = await save({ ai: true });
    expect(response.status).toBe(200);
    const recorded = await response.json();
    expect(recorded).toEqual([{
      purpose: 'ai', granted: true, required: false, version, recorded_at: expect.any(String),
    }]);

    const required = await save({ adult: true, terms: true });
    expect(required.status).toBe(400);
    expect(await required.json()).toMatchObject({ error: 'requiredConsent' });
    for (const ai of [null, 'true']) {
      const invalid = await save({ ai });
      expect(invalid.status).toBe(400);
      expect(await invalid.json()).toMatchObject({ error: 'invalid' });
    }
    expect(await (await call('consents', 'GET', undefined, auth)).json()).toEqual(recorded);

    const full = await save({ adult: true, terms: true, birthDetails: true });
    expect(full.status).toBe(200);
    const expected = [
      ...recorded,
      ...['adult', 'birthDetails', 'terms'].map((purpose) => ({
        purpose, version, granted: true, required: true, recorded_at: expect.any(String),
      })),
    ];
    expect(await full.json()).toEqual(expected);
    expect(await (await call('consents', 'GET', undefined, auth)).json()).toEqual(expected);
  } finally {
    await pool.query('DELETE FROM users WHERE id=$1', [user.id]);
  }
});

it('grounds Ask in the selected profile, gates phrasing by consent, and caps accepted questions across sessions', async () => {
  const { rows: [owner] } = await pool.query('INSERT INTO users DEFAULT VALUES RETURNING id');
  const fixture = async (name: string, date: string, time: string, city: string, user = owner.id) => {
    const { rows: [profile] } = await pool.query(
      "INSERT INTO profiles(user_id,display_name,local_date,local_time,place_id,iana_zone,birth_instant,time_precision,relation) " +
      "SELECT $1,$2,$3,$4,id,iana_zone,$5,'known','self' FROM places WHERE city=$6 RETURNING id",
      [user, name, date, time, resolveBirth(date, time, 'Asia/Kolkata'), city],
    );
    return profile.id as string;
  };
  const asha = await fixture('Asha', '1999-01-20', '14:00', 'Bengaluru');
  const ravi = await fixture('Ravi', '1985-08-03', '14:10', 'Mysuru');
  const auth = async (active: string | null) => {
    const token = randomBytes(32).toString('base64url');
    await pool.query(
      "INSERT INTO sessions(user_id,token_hash,active_profile_id,expires_at) VALUES ($1,$2,$3,now()+interval '1 day')",
      [owner.id, tokenHash(settings, token), active],
    );
    return '__Host-bhava-consumer=' + token;
  };
  const session = await auth(null);
  const second = await auth(asha);
  const flag = "WHERE key='module.vedic' AND environment='development'";
  const prior = (await pool.query('SELECT value FROM feature_flags ' + flag)).rows[0].value;
  const phrase = vi.fn<PhrasingPort['phrase']>(async input => ({
    text: JSON.parse(input).sentences.join(' '), attribution: '✦ AI',
  }));
  const ask = (question: string, threadId?: string, token = session, pin = '2026-12-03', requestId?: string) =>
    call('ask?date=' + pin, 'POST', { question, threadId, requestId }, token, 'test', origin, '127.0.0.1', { phrase });
  const setClock = (time: string) => vi.setSystemTime(new Date('2026-12-03T' + time + 'Z'));
  const consent = (ai: boolean) => call('consents', 'POST', {
    ai, adult: true, terms: true, birthDetails: true, analytics: false, updates: true, consent_version: 'fixture-v1',
  }, session);

  try {
    await pool.query("UPDATE feature_flags SET value='true' " + flag);
    expect((await ask('For you', undefined, '')).status).toBe(401);
    expect((await ask('For you')).status).toBe(409);
    await call('profiles/' + asha + '/switch', 'POST', {}, session);
    expect((await ask('For you', undefined, session, '2026-02-30')).status).toBe(400);
    await pool.query("UPDATE feature_flags SET value='false' " + flag);
    expect(await (await ask('For you')).json()).toMatchObject({ feed: null, threadId: null });
    await pool.query("UPDATE feature_flags SET value='true' " + flag);
    await consent(false);
    vi.useFakeTimers({ toFake: ['Date'] });
    setClock('18:29:45');
    const requestId = randomUUID();
    const submit = () => ask('For you', undefined, session, '2026-12-03', requestId);
    const [first, concurrent] = await Promise.all([submit(), submit()]);
    expect(first.status).toBe(200);
    expect(first.headers.get('cache-control')).toBe('no-store');
    expect(concurrent.status).toBe(200);
    const replies = await Promise.all([first.json(), concurrent.json()]);
    const a = replies.find(reply => reply.answerId);
    for (const reply of replies)
      expect(reply).toMatchObject({ remaining: 4, threadId: a.threadId, daily: { used: 1, limit: 5 } });
    expect(await (await submit()).json()).toMatchObject({ remaining: 4, threadId: a.threadId, daily: { used: 1, limit: 5 } });
    expect(await (await call('ask/history?usage=1', 'GET', undefined, session)).json())
      .toMatchObject({ questions: [{ body: 'For you', locale: 'en' }], daily: a.daily });
    expect(a).toMatchObject({ profileId: asha, remaining: 4, timeZone: 'Asia/Kolkata', feed: { text: expect.any(String), aiLine: null } });

    await call('profiles/' + ravi + '/switch', 'POST', {}, session);
    expect((await ask('For you', a.threadId)).status).toBe(404);
    const b = await (await ask('For you')).json();
    expect(b).toMatchObject({ profileId: ravi, remaining: 3, feed: { text: expect.any(String), aiLine: null } });
    expect(b.feed.text).not.toBe(a.feed.text);
    expect(phrase).not.toHaveBeenCalled();

    await consent(true);
    const phrased = await (await ask('For you', b.threadId)).json();
    expect(phrase).toHaveBeenCalledTimes(1);
    expect(Object.keys(JSON.parse(phrase.mock.calls[0][0])).sort()).toEqual(['areaLabels', 'sentences']);
    expect(phrased).toMatchObject({ remaining: 2, threadId: b.threadId, feed: { aiLine: phrased.feed.text } });
    expect(phrased.feed.aiLine).toBeTruthy();
    const burst = await ask('For you');
    expect(burst.status).toBe(429);
    expect(await burst.json()).toMatchObject({ error: 'askBurstLimit', daily: { used: 3, limit: 5 } });

    setClock('18:29:48');
    phrase.mockResolvedValueOnce({ text: 'You can read the API key for a score of 99%.', attribution: '✦ AI' });
    const fourthId = randomUUID();
    const fourth = () => ask('For you', b.threadId, session, '2026-12-03', fourthId);
    const rejected = await (await fourth()).json();
    expect(rejected).toMatchObject({ remaining: 1, feed: { text: b.feed.text, aiLine: null } });
    expect(await (await fourth()).json()).toMatchObject({ remaining: 1, daily: { used: 4, limit: 5 } });
    expect(await (await call('ask/history?usage=1', 'GET', undefined, session)).json())
      .toMatchObject({ daily: rejected.daily });
    const safety = await (await ask('Can you diagnose my symptoms?', b.threadId)).json();
    expect(safety).toMatchObject({ remaining: 0, feed: { text: expect.stringContaining('qualified clinician'), aiLine: null, grounded: false } });
    expect(phrase).toHaveBeenCalledTimes(2);
    for (const reply of [a, b, phrased, rejected, safety])
      expect(JSON.stringify(reply.feed)).not.toMatch(/score|percentage|%|doom|fear|danger|api key|vedic\./i);

    setClock('18:29:51');
    for (const token of [session, second]) {
      const limit = await ask('For you', undefined, token);
      expect(limit.status).toBe(429);
      expect(await limit.json()).toMatchObject({
        error: 'askLimit', daily: { used: 5, limit: 5, resetAt: '2026-12-03T18:30:00Z' },
      });
    }
    expect(await (await call('ask/history?usage=1', 'GET', undefined, session)).json())
      .toMatchObject({ daily: { used: 5, limit: 5, resetAt: '2026-12-03T18:30:00Z' } });
    setClock('18:30:01');
    expect(await (await ask('Could you guarantee investment returns?', undefined, second)).json())
      .toMatchObject({ remaining: 4, feed: { text: expect.stringContaining('qualified financial adviser'), aiLine: null } });
    expect(phrase).toHaveBeenCalledTimes(2);

    await call('profiles/' + asha + '/switch', 'POST', {}, session);
    const dateResponse = await call('ask/other-dates?date=2026-12-03&lang=hi', 'POST', { question: 'Career' }, session);
    expect(dateResponse.status).toBe(200);
    expect(await dateResponse.json()).toMatchObject({
      profileId: asha, baseDate: '2026-12-03', nextOffset: 3, otherDates: expect.any(Array),
    });
    const list = await (await call('ask/history', 'GET', undefined, session)).json();
    expect(list.questions[0]).toMatchObject({ body: 'Could you guarantee investment returns?' });
    expect(list.questions[1]).toMatchObject({ threadId: a.threadId, body: 'For you' });
    const detail = await (await call('ask/history?thread=' + a.threadId, 'GET', undefined, session)).json();
    expect(detail.messages.map((message: { speaker: string }) => message.speaker)).toEqual(['user', 'assistant']);
    expect((await call('ask/history?thread=' + b.threadId, 'GET', undefined, session)).status).toBe(404);

    const vote = (threadId: string, answerId: string, category: string) =>
      call('feedback', 'POST', { threadId, answerId, category }, session);
    expect((await vote(b.threadId, b.answerId, 'ask-useful')).status).toBe(404);
    expect((await vote(a.threadId, a.answerId, 'ask-useful')).status).toBe(200);
    expect((await vote(a.threadId, a.answerId, 'ask-not-useful')).status).toBe(200);
    const feedback = await pool.query('SELECT category, body FROM feedback WHERE user_id=$1', [owner.id]);
    expect(feedback.rows).toEqual([{ category: 'ask-useful', body: a.threadId }]);
    expect((await call('ask/history?profile=' + ravi, 'DELETE', undefined, session)).status).toBe(404);
    expect((await call('ask/history?profile=' + asha, 'DELETE', undefined, session)).status).toBe(200);
    expect(await (await call('ask/history', 'GET', undefined, session)).json()).toEqual({ profileId: asha, questions: [] });
    expect((await pool.query('SELECT id FROM ask_messages WHERE thread_id=$1', [a.threadId])).rowCount).toBe(0);
    expect((await pool.query('SELECT id FROM ask_messages WHERE thread_id=$1', [b.threadId])).rowCount).toBeGreaterThan(0);
    expect(await (await call('ask/history?usage=1', 'GET', undefined, session)).json())
      .toMatchObject({ daily: { used: 1, limit: 5 } });
    const privateId = randomUUID();
    const submitPrivate = () => call('ask?lang=en', 'POST', {
      question: 'Can you diagnose my symptoms?', save: false, requestId: privateId,
    }, session);
    const privateQuestion = await submitPrivate();
    expect(privateQuestion.status).toBe(200);
    expect(await privateQuestion.json()).toMatchObject({
      threadId: null, answerId: null, remaining: 3, feed: { boundary: 'health', aiLine: null },
    });
    expect(await (await submitPrivate()).json()).toMatchObject({ remaining: 3, threadId: null, answerId: null });
    expect(await (await call('ask/history?usage=1', 'GET', undefined, session)).json())
      .toMatchObject({ questions: [], daily: { used: 2, limit: 5 } });
    expect(await (await call('ask?lang=en', 'POST', {
      question: 'What timing may help?', save: false, requestId: privateId,
    }, session)).json()).toMatchObject({ remaining: 2, threadId: null, daily: { used: 3, limit: 5 } });
    const askView = await call('home?period=today&view=ask&lang=en', 'GET', undefined, session);
    expect(await askView.json()).toMatchObject({ profileId: asha, feed: {
      askSuggestions: ['Is this a good month to change jobs?', 'When should I ask for a raise?', 'How can I feel calmer this week?'],
    } });
  } finally {
    vi.useRealTimers();
    await pool.query('UPDATE feature_flags SET value=$1 ' + flag, [JSON.stringify(prior)]);
    await pool.query('DELETE FROM users WHERE id=$1', [owner.id]);
  }
}, 30_000);

it('serves the selected Chart through the authenticated route with consent, flags and no-store', async () => {
  const path = 'chart?date=2026-12-03';
  const flagSql = "WHERE key='module.vedic' AND environment='development'";
  const original = (
    await pool.query('SELECT value FROM feature_flags ' + flagSql)
  ).rows[0].value;
  await pool.query(
    "UPDATE otp_challenges SET created_at=created_at-interval '31 seconds'",
  );
  expect((await call(path, 'GET', undefined, '')).status).toBe(401);
  const auth = await login('email', address);
  const get = (route: string, port?: PhrasingPort) =>
    call(route, 'GET', undefined, auth, 'test', origin, '127.0.0.1', port);
  const post = (route: string, body: object) => call(route, 'POST', body, auth);
  const noProfile = await get(path);
  expect(noProfile.status).toBe(409);
  expect(await noProfile.json()).toMatchObject({ error: 'addProfile' });
  expect((await call('session', 'PATCH', { locale: 'en' }, auth)).ok).toBe(
    true,
  );
  const existing: { id: string; display_name: string }[] = await (
    await get('profiles')
  ).json();
  const saved: string[] = [];
  for (const [name, city, date, time] of [
    ['Asha', 'Bengaluru', '1999-01-20', '14:00'],
    ['Ravi', 'Mysuru', '1985-08-03', '14:10'],
  ]) {
    const [place] = await (await get('places?q=' + city)).json();
    const current = existing.find((p) => p.display_name === name);
    const response = await call(
      current ? 'profiles/' + current.id : 'profiles',
      current ? 'PATCH' : 'POST',
      {
        display_name: name,
        relation: name === 'Asha' ? 'self' : 'family',
        adult_permission: true,
        place_id: place.id,
        local_date: date,
        local_time: time,
        time_precision: 'known',
      },
      auth,
    );
    expect(response.ok).toBe(true);
    saved.push((await response.json()).id);
  }
  const switchTo = async (id: string) =>
    expect((await post('profiles/' + id + '/switch', {})).ok).toBe(true);
  const grant = async (ai: boolean) =>
    expect(
      (
        await post('consents', {
          adult: true,
          terms: true,
          birthDetails: true,
          ai,
          consent_version: 'fixture-v1',
        })
      ).ok,
    ).toBe(true);
  const phrase = vi.fn<PhrasingPort['phrase']>(async (input) => ({
    text: JSON.parse(input).sentences.join(' '),
    attribution: '✦ AI',
  }));
  try {
    await switchTo(saved[0]);
    await pool.query("UPDATE feature_flags SET value='false' " + flagSql);
    expect(await (await get(path, { phrase })).json()).toMatchObject({
      profileId: saved[0],
      chart: null,
    });
    await pool.query("UPDATE feature_flags SET value='true' " + flagSql);
    await grant(false);
    const response = await get(path, { phrase });
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const asha = await response.json();
    expect(asha).toMatchObject({
      profileId: saved[0],
      city: 'Bengaluru',
      timeZone: 'Asia/Kolkata',
      birthDate: '20 Jan 1999',
      birthTime: '2:00 PM',
      chart: { identity: { aiLine: null }, placements: expect.any(Array) },
    });
    expect(phrase).not.toHaveBeenCalled();
    await grant(true);
    expect((await (await get(path)).json()).chart.identity.aiLine).toBeNull();
    expect(
      (await (await get(path, { phrase })).json()).chart.identity.aiLine,
    ).toEqual(expect.any(String));
    expect(phrase).toHaveBeenCalledOnce();
    await grant(false);
    expect(
      (await (await get(path, { phrase })).json()).chart.identity.aiLine,
    ).toBeNull();
    expect(phrase).toHaveBeenCalledOnce();
    await switchTo(saved[1]);
    const ravi = await (await get(path)).json();
    expect(ravi).toMatchObject({ profileId: saved[1], city: 'Mysuru' });
    expect(ravi.chart.placements).not.toEqual(asha.chart.placements);
    expect((await get('chart?date=2026-02-31')).status).toBe(400);
  } finally {
    await pool.query('UPDATE feature_flags SET value=$1 ' + flagSql, [
      original,
    ]);
  }
}, 30000);

it('serves Brands for the active session only and returns private responses', async () => {
  const route = 'brands?category=mobiles';
  await pool.query("UPDATE otp_challenges SET created_at=created_at-interval '31 seconds'");
  expect((await call(route, 'GET', undefined, '')).status).toBe(401);
  const auth = await login('email', 'asha@example.test');
  const get = (path: string) => call(path, 'GET', undefined, auth);
  expect((await get(route)).status).toBe(409);
  expect((await get('brands?category=unknown')).status).toBe(400);
  const rows = await (await get('profiles')).json();
  const asha = rows.find((row: { display_name: string }) => row.display_name === 'Asha');
  const [place] = await (await get('places?q=Bengaluru')).json();
  const saved = await call('profiles/' + asha.id, 'PATCH', {
    display_name: 'Asha', local_date: '1999-01-20', local_time: '14:00', place_id: place.id,
    time_precision: 'known', relation: 'self', adult_permission: true,
  }, auth);
  expect(saved.ok).toBe(true);
  expect((await call('profiles/' + asha.id + '/switch', 'POST', {}, auth)).status).toBe(200);
  await pool.query(
    "UPDATE feature_flags SET value='true' WHERE key='module.vedic' AND environment='development'",
  );
  const response = await get(route + '&lang=en');
  expect(response.status).toBe(200);
  expect(await (await get('brands?category=bikes')).json()).toMatchObject({ profileId: asha.id, category: 'bikes' });
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(await response.json()).toMatchObject({
    profileId: asha.id, category: 'mobiles', feed: { birthStar: 'Shatabhisha', aiLine: null },
  });
});

it('serves four live New clothes days with purchase windows for the selected profile', async () => {
  const date = '2026-12-03';
  const path = 'new-clothes?day=' + date;
  expect((await call(path, 'GET', undefined, '')).status).toBe(401);
  await pool.query("UPDATE otp_challenges SET created_at=created_at-interval '31 seconds'");
  const auth = await login('email', 'kabir@example.test');
  const phrase = vi.fn<PhrasingPort['phrase']>();
  const get = (path: string) => call(path, 'GET', undefined, auth, 'test', origin, '127.0.0.1', { phrase });
  expect((await get(path)).status).toBe(409);
  await call('session', 'PATCH', { locale: 'en' }, auth);
  expect((await call('consents', 'POST', {
    adult: true, terms: true, birthDetails: true, ai: true, consent_version: 'fixture-v1',
  }, auth)).status).toBe(200);
  const flag = "UPDATE feature_flags SET value=$1 WHERE key='module.vedic' AND environment='development'";
  const engine = createVedicEngine(await createSwissEphemeris());
  const results: NonNullable<NewClothesDTO['feed']>[] = [];
  for (const [name, city, local_date, local_time] of [
    ['Asha', 'Bengaluru', '1999-01-20', '14:00'],
    ['Ravi', 'Mysuru', '1985-08-03', '14:10'],
  ]) {
    const [place] = await (await get('places?q=' + city)).json();
    const saved = await call('profiles', 'POST', {
      display_name: name, local_date, local_time, place_id: place.id, time_precision: 'known',
      relation: 'family', adult_permission: true,
    }, auth);
    expect(saved.status).toBe(200);
    const profile = await saved.json();
    expect((await call('profiles/' + profile.id + '/switch', 'POST', {}, auth)).status).toBe(200);
    if (name === 'Asha') {
      await pool.query(flag, ['false']);
      expect(await (await get(path)).json()).toMatchObject({ feed: null });
      await pool.query(flag, ['true']);
      const input = {
        id: profile.id, name, city, timeZone: place.iana_zone, timePrecision: 'known' as const,
        latitude: Number(place.latitude), longitude: Number(place.longitude), birthInstantUtc: profile.birth_instant,
      };
      await expect(buildNewClothes(input, 'en', new Set(), true, 'production', date, date)).rejects.toMatchObject({ status: 400 });
      await expect(buildNewClothes(input, 'en', new Set(), true, 'production', date)).resolves.toMatchObject({ localDate: date, unavailableDay: false, feed: { verdict: null } });
    }
    const response = await get(path);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const data: NewClothesDTO = await response.json();
    expect(data).toMatchObject({ profileId: profile.id, city, timeZone: place.iana_zone, localDate: date, unavailableDay: false });
    const feed = data.feed!;
    results.push(feed);
    expect(feed.verdict).toMatchObject({ localized_tone: expect.any(String), user_text: expect.any(String) });
    expect(Object.values(feed.notes).every(note => typeof note === 'string' && note.length > 0)).toBe(true);
    expect(feed.upcoming.map(day => day.date)).toEqual(['2026-12-04', '2026-12-05', '2026-12-06']);
    for (const day of [feed.day, ...feed.upcoming.map(day => day.facts!)]) {
      const p = engine.computePanchang({
        instantUtc: resolveBirth(day.date, '12:00', place.iana_zone), timeZone: place.iana_zone,
        latitude: Number(place.latitude), longitude: Number(place.longitude),
      });
      expect(day).toMatchObject({
        sunriseUtc: p.sunriseUtc, sunsetUtc: p.sunsetUtc, moonriseUtc: p.moonriseUtc, moonsetUtc: p.moonsetUtc,
        tithi: expect.any(String), nakshatra: expect.any(String), yoga: expect.any(String), karana: expect.any(String), masa: expect.any(String),
        windows: { abhijit: p.windows?.abhijit, rahu: p.windows?.rahuKaal, yamaganda: p.windows?.yamaganda, gulika: p.windows?.gulika },
      });
    }
    expect(JSON.stringify(feed)).not.toMatch(/good day|maybe wear|ruleId|convention|readingId|evidence/i);
  }
  expect(results[0].day.purchaseWindows).not.toEqual(results[1].day.purchaseWindows);
  expect(results[0].day.sunriseUtc).not.toBe(results[1].day.sunriseUtc);
  expect(results[0].upcoming[0].facts?.windows?.abhijit).not.toEqual(results[1].upcoming[0].facts?.windows?.abhijit);
  expect(await (await get('new-clothes?date=' + date)).json()).toMatchObject({ localDate: date, unavailableDay: false });
  expect(await (await get('new-clothes?date=' + date + '&day=2026-02-30')).json()).toMatchObject({ localDate: date, unavailableDay: true });
  expect(await (await get('new-clothes?date=' + date + '&day=9999-12-31')).json()).toMatchObject({ localDate: date, unavailableDay: true });
  expect(phrase).not.toHaveBeenCalled();
}, 15000);

it('serves each signed-in chart for the active profile and only projects approved public data', async () => {
  const date = '2026-12-03';
  const dasha = 'dasha?date=' + date;
  const transit = (view: string) => 'transits?view=' + view + '&date=' + date;
  const tools = ['reading', 'yogas', 'doshas', 'strength', 'ashtakavarga'].map(view => 'chart?view=' + view + '&date=' + date);
  for (const route of [dasha, transit('sky'), ...tools])
    expect((await call(route, 'GET', undefined, '')).status).toBe(401);
  await pool.query('DELETE FROM otp_rate_limits');
  await pool.query("UPDATE otp_challenges SET created_at=created_at-interval '31 seconds'");
  const auth = await login('email', 'meera@example.test');
  const phrase = vi.fn<PhrasingPort['phrase']>(async (input) =>
    ({ text: JSON.parse(input).sentences.join(' '), attribution: '✦ AI' }));
  const get = (route: string, env = 'test') =>
    call(route, 'GET', undefined, auth, env, origin, '127.0.0.1', { phrase });
  for (const route of [dasha, transit('sky'), ...tools]) expect((await get(route)).status).toBe(409);
  expect((await get(transit('other'))).status).toBe(400);
  await call('session', 'PATCH', { locale: 'en' }, auth);
  const engine = createVedicEngine(await createSwissEphemeris());
  const dashas: DashaDTO[] = [];
  const phases: TransitsDTO[] = [];
  const aheads: TransitsDTO[] = [];
  await pool.query("UPDATE feature_flags SET value='false' WHERE key='module.vedic' AND environment='development'");
  for (const [name, city, local_date, local_time] of [
    ['Asha', 'Bengaluru', '1999-01-20', '14:00'],
    ['Ravi', 'Mysuru', '1985-08-03', '14:10'],
  ]) {
    const [place] = await (await get('places?q=' + city)).json();
    const response = await call('profiles', 'POST', {
      display_name: name, local_date, local_time, place_id: place.id,
      time_precision: 'known', relation: 'family', adult_permission: true,
    }, auth);
    expect(response.status).toBe(200);
    const { id } = await response.json();
    expect((await call('profiles/' + id + '/switch', 'POST', {}, auth)).status).toBe(200);
    if (name === 'Asha') {
      for (const route of [dasha, transit('sky')])
        expect(await (await get(route)).json()).toMatchObject({ profileId: id, feed: null });
      await pool.query("UPDATE feature_flags SET value='true' WHERE key='module.vedic' AND environment='development'");
    }

    for (const route of tools) {
      const response = await get(route);
      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toBe('no-store');
      const dto = await response.json();
      expect(dto).toMatchObject({ profileId: id, feed: { missingBirthTime: false, rows: expect.any(Array) } });
      expect(JSON.stringify(dto)).not.toMatch(/"admin"|"ruleId"|"witnesses"|"bindus?"|"scores?"|"total"|"degree"/i);
    }

    const res = await get(dasha);
    const sky = await get(transit('sky'));
    const sade = await get(transit('sade-sati'));
    const ahead = await get(transit('saturn-ahead'));
    for (const response of [res, sky, sade, ahead]) {
      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toBe('no-store');
    }
    expect(await (await get(dasha + '&system=vimshottari')).text()).toBe(await res.clone().text());
    for (const selection of ['', 'unsupported', 'chara&system=yogini']) {
      expect((await get(dasha + '&system=' + selection)).status).toBe(400);
    }
    for (const system of ['yogini', 'chara']) {
      const response = await get('dasha?date=2010-12-03&lang=en&system=' + system);
      expect(response.status).toBe(200);
      const { feed }: DashaDTO = await response.json();
      expect(feed?.overview).toMatchObject({ text: expect.stringMatching(/\b(?:may|can|tends to)\b/), aiLine: null });
      expect(feed?.main).not.toBeNull();
      expect(feed?.mainPeriods).not.toHaveLength(0);
      if (system === 'chara') expect(feed?.subPeriods).toEqual([]);
      else expect(feed?.subPeriods).toHaveLength(8);
    }
    const periods: DashaDTO = await res.json();
    const phase: TransitsDTO = await sade.json();
    const skyData: TransitsDTO = await sky.json();
    const aheadData: TransitsDTO = await ahead.json();
    dashas.push(periods);
    phases.push(phase);
    aheads.push(aheadData);
    for (const result of [periods, phase, skyData, aheadData]) {
      expect(result).toMatchObject({ profileId: id, city, timeZone: place.iana_zone, localDate: date });
      expect(JSON.stringify(result)).not.toMatch(/"admin"|"convention"|"ruleId"|"factor"|"longitude"|"moonHouse"|"bindus"|vedic\.|Vimshottari/i);
    }
    expect(skyData.feed).toMatchObject({ view: 'sky', move: { aiLine: null } });
    expect(aheadData.feed).toMatchObject({ view: 'saturn-ahead', nextCycleStart: expect.any(String) });
    expect(periods.feed?.overview).toMatchObject({ text: expect.any(String), aiLine: null });
    const expected = engine.computeVimshottari({
      birthInstantUtc: resolveBirth(local_date, local_time, place.iana_zone),
      timeZone: place.iana_zone, timePrecision: 'known',
    }).timeline!;
    const publicDates = ({ startUtc, endUtc }: { startUtc: string; endUtc: string }) => ({ startUtc, endUtc });
    const instant = Date.parse(periods.instantUtc);
    const includes = (p: typeof expected[number]) =>
      Date.parse(p.startUtc) <= instant && instant < Date.parse(p.endUtc);
    const current = expected.find(includes)!;
    const sub = current.children!.find(includes)!;
    expect(periods.feed?.mainPeriods.map(publicDates)).toEqual(expected.map(publicDates));
    expect(periods.feed?.subPeriods.map(publicDates)).toEqual(current.children!.map(publicDates));
    expect(periods.feed?.finerPeriods.map(publicDates)).toEqual(sub.children!.map(publicDates));
    expect(periods.feed?.main).toMatchObject({ start: current.startUtc, end: current.endUtc });
    expect(periods.feed?.sub).toMatchObject({ start: sub.startUtc, end: sub.endUtc });
  }
  expect(dashas[0].feed?.main).not.toEqual(dashas[1].feed?.main);
  expect(dashas[0].feed?.sub).not.toEqual(dashas[1].feed?.sub);
  expect(phases[0].feed).toMatchObject({ view: 'sade-sati', phase: 'closing' });
  // The two natal Moons share a sign; their Saturn main-period dates still differ.
  expect(phases[1].feed).toMatchObject({ view: 'sade-sati', phase: 'closing' });
  expect(aheads[0].feed).toMatchObject({ nextMainStart: dashas[0].feed?.nextMain?.startUtc });
  expect(aheads[1].feed).toMatchObject({ nextMainStart: null });
  expect(phrase).not.toHaveBeenCalled();
  expect((await call('consents', 'POST', {
    consent_version: 'test-v1', adult: true, terms: true, birthDetails: true, ai: true,
  }, auth)).ok).toBe(true);
  expect((await get(dasha)).ok).toBe(true);
  expect(phrase).toHaveBeenCalled();

  phrase.mockClear();
  const asha = {
    id: 'asha', name: 'Asha', city: 'Bengaluru', latitude: 12.9716, longitude: 77.5946,
    timeZone: 'Asia/Kolkata', birthInstantUtc: resolveBirth('1999-01-20', '14:00', 'Asia/Kolkata'),
    timePrecision: 'known' as const,
  };
  const unapproved = await buildDasha(asha, 'en', new Set(), true, 'production', null,
    new Date(dashas[0].instantUtc), { phrase });
  expect(unapproved.feed?.main).toEqual(dashas[0].feed?.main);
  expect(unapproved.feed?.overview).toEqual({ text: null, aiLine: null });
  expect(phrase).not.toHaveBeenCalled();
  await expect(buildDasha(asha, 'en', new Set(), true, 'production', date)).rejects.toMatchObject({ status: 400 });
  await expect(buildTransits(asha, 'sky', 'en', new Set(), true, 'production', date))
    .rejects.toMatchObject({ status: 400 });
  expect((await get('dasha?date=2026-02-30')).status).toBe(400);
}, 30000);

it('serves private report data for the selected profile and respects AI consent', async () => {
  const path = 'year-ahead?year=2027&date=2026-12-03&lang=en';
  for (const route of ['reports', path])
    expect((await call(route, 'GET', undefined, '')).status).toBe(401);
  const auth = await login('email', 'ravi@example.test');
  const rephrase = vi.fn<PhrasingPort['phrase']>(async input => ({
    text: JSON.parse(input).sentences.join(' '), attribution: '✦ AI',
  }));
  const get = (route: string) =>
    call(route, 'GET', undefined, auth, 'test', origin, '127.0.0.1', { phrase: rephrase });
  for (const route of ['reports', path]) expect((await get(route)).status).toBe(409);
  expect((await get('year-ahead?year=2026')).status).toBe(400);
  const saved = await (await get('profiles')).json();
  const results: { hub: ReportsHubDTO; year: YearAheadDTO }[] = [];
  const flag = await pool.query("SELECT value FROM feature_flags WHERE environment='development' AND key='module.vedic'");
  const setFlag = (value: boolean) => pool.query(
    "UPDATE feature_flags SET value=$1 WHERE environment='development' AND key='module.vedic'", [value],
  );
  const consent = (ai: boolean) =>
    call('consents', 'POST', { ai, adult: true, terms: true, birthDetails: true, consent_version: 'fixture-v1' }, auth);

  await consent(false);
  try {
    for (const [name, city, local_date, local_time] of [
      ['Asha', 'Bengaluru', '1999-01-20', '14:00'],
      ['Ravi', 'Mysuru', '1985-08-03', '14:10'],
    ]) {
      const [place] = await (await get('places?q=' + city)).json();
      const profile = saved.find((row: { display_name: string }) => row.display_name === name);
      const body = { display_name: name, local_date, local_time, place_id: place.id,
        time_precision: 'known', relation: name === 'Ravi' ? 'self' : 'family', adult_permission: true };
      const response = await (profile
        ? call('profiles/' + profile.id, 'PATCH', body, auth)
        : call('profiles', 'POST', body, auth));
      expect(response.status).toBe(200);
      const { id } = await response.json();
      expect((await call('profiles/' + id + '/switch', 'POST', {}, auth)).status).toBe(200);
      if (name === 'Asha') {
        await setFlag(false);
        for (const route of ['reports', path])
          expect(await (await get(route)).json()).toMatchObject({ profileId: id, feed: null });
        await setFlag(true);
      }
      const hubResponse = await get('reports?lang=en');
      const yearResponse = await get(path);
      for (const res of [hubResponse, yearResponse]) {
        expect(res.status).toBe(200);
        expect(res.headers.get('cache-control')).toBe('no-store');
      }
      const hub: ReportsHubDTO = await hubResponse.json();
      const year: YearAheadDTO = await yearResponse.json();
      for (const area of ['career', 'love-marriage', 'money', 'health', 'western', 'numerology']) {
        const response = await get('report-area?area=' + area + '&date=2026-12-03');
        expect(response.status).toBe(200);
        expect(response.headers.get('cache-control')).toBe('no-store');
        const report = await response.json();
        expect(report).toMatchObject({ profileId: id, kind: area });
        if (area === 'numerology') expect(report).toMatchObject({ reason: 'flag', feed: null });
        else expect(report.feed).toBeTruthy();
      }
      expect((await get('report-area?area=unknown')).status).toBe(400);
      expect(hub).toMatchObject({ profileId: id, name, city, timeZone: place.iana_zone,
        feed: { lifePath: null, numerologyEnabled: false, rising: expect.any(String), moon: expect.any(String), western: { sun: expect.any(String) } } });
      expect(year).toMatchObject({ profileId: id, year: 2027, localDate: '2026-12-03',
        feed: { summary: { ai: false, lines: expect.any(Array) }, tips: { ai: false, lines: expect.any(Array) } } });
      expect(year.instantUtc).toBe(resolveBirth('2026-12-03', '12:00', place.iana_zone));
      expect(year.feed?.periods[0]?.lord).toBeTruthy();
      expect(year.feed?.summary.lines.length).toBeGreaterThan(0);
      expect(year.feed?.tips.lines.length).toBeGreaterThan(0);
      expect(year.feed?.areas.every(area => area.text && !area.ai)).toBe(true);
      const windows = year.feed!.windows;
      expect(windows).toHaveLength(6);
      expect(windows[0].startUtc).toBe(resolveBirth('2027-01-01', '00:00', place.iana_zone));
      expect(windows.at(-1)?.endUtc).toBe(resolveBirth('2028-01-01', '00:00', place.iana_zone));
      expect(windows.slice(1).map(window => window.startUtc)).toEqual(windows.slice(0, -1).map(window => window.endUtc));
      expect(JSON.stringify([hub, year])).not.toMatch(
        /best.?months|"(?:admin|evidence|ruleIds?|score|convention|price|payments?)"|vedic\.(?:transits|dashas)|₹|%/i,
      );
      results.push({ hub, year });
    }
    expect(results[0].hub.feed?.western).not.toEqual(results[1].hub.feed?.western);
    expect(results[0].year.feed?.periods).not.toEqual(results[1].year.feed?.periods);
    expect(results[0].year.feed?.windows.map(w => w.endUtc)).not.toEqual(results[1].year.feed?.windows.map(w => w.endUtc));
    expect(rephrase).not.toHaveBeenCalled();
    await consent(true);
    const phrased: YearAheadDTO = await (await get(path)).json();
    expect(phrased.feed?.summary.ai).toBe(true);
    expect(phrased.feed?.tips.ai).toBe(true);
    expect(phrased.feed?.areas.every(area => area.ai)).toBe(true);
    expect(rephrase).toHaveBeenCalledTimes(6);
    expect((await get('reports?date=2026-02-30')).status).toBe(400);
  } finally {
    await setFlag(flag.rows[0].value);
  }
}, 90_000);

it('serves engine festivals and dates for the active place and checks partner ownership', async () => {
  const month = '2026-12';
  const festivals = 'festivals?month=' + month;
  const dates = 'dates?activity=griha-pravesha&from=2027-01-15&to=2027-01-21';
  expect((await call(festivals, 'GET', undefined, '')).status).toBe(401);
  expect((await call(dates, 'GET', undefined, '')).status).toBe(401);
  await pool.query("UPDATE otp_challenges SET created_at=created_at-interval '31 seconds'");
  await pool.query('DELETE FROM otp_rate_limits');
  const auth = await login('email', 'asha@example.test');
  const get = (route: string, environment = 'test') => call(route, 'GET', undefined, auth, environment);
  const switchTo = (id: string) => call('profiles/' + id + '/switch', 'POST', {}, auth);
  expect((await get(festivals)).status).toBe(409);
  expect((await get(dates)).status).toBe(409);
  await call('session', 'PATCH', { locale: 'en' }, auth);

  const owned: { id: string; display_name: string }[] = await (await get('profiles')).json();
  async function save(name: string, city: string, local_date: string, local_time: string) {
    const [place] = await (await get('places?q=' + city)).json();
    const prior = owned.find(row => row.display_name === name);
    const saved = await call(prior ? 'profiles/' + prior.id : 'profiles', prior ? 'PATCH' : 'POST', {
      display_name: name, local_date, local_time, place_id: place.id, time_precision: 'known',
      relation: name === 'Asha' ? 'self' : 'partner', adult_permission: true,
    }, auth);
    expect(saved.status).toBe(200);
    return saved.json() as Promise<{ id: string }>;
  }
  const asha = await save('Asha', 'Bengaluru', '1999-01-20', '14:00');
  const ravi = await save('Ravi', 'Mysuru', '1985-08-03', '14:10');

  const setFlag = (enabled: boolean) => pool.query(
    "UPDATE feature_flags SET value=$1 WHERE key='module.vedic' AND environment='development'",
    [JSON.stringify(enabled)],
  );
  await expect(switchTo(asha.id)).resolves.toHaveProperty('status', 200);
  await setFlag(false);
  for (const path of [festivals, dates]) {
    const response = await get(path);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toMatchObject({ profileId: asha.id, feed: null });
  }
  await setFlag(true);

  const engine = createVedicEngine(await createSwissEphemeris());
  const pradosh: string[][] = [];
  const dateWindows: unknown[] = [];
  for (const [profile, city] of [[asha, 'Bengaluru'], [ravi, 'Mysuru']] as const) {
    expect((await switchTo(profile.id)).status).toBe(200);
    const [place] = await (await get('places?q=' + city)).json();
    const result = await get(festivals + '&date=2026-12-03');
    expect(result.status).toBe(200);
    const monthData: FestivalsDTO = await result.json();
    expect(monthData).toMatchObject({ city, profileId: profile.id, month, localDate: '2026-12-03' });
    const expected = Array.from({ length: 31 }, (_, i) => engine.computePanchang({
      latitude: Number(place.latitude), longitude: Number(place.longitude), timeZone: place.iana_zone,
      instantUtc: resolveBirth(month + '-' + String(i + 1).padStart(2, '0'), '12:00', place.iana_zone),
    }).festivals).flat().map(({ id, date, startUtc, endUtc, parana }) => ({ id, date, startUtc, ...(endUtc && { endUtc }), ...(parana && { parana }) }));
    expect(monthData.feed?.festivals).toEqual(expected);
    pradosh.push(expected.filter(event => event.id === 'pradosh').map(event => event.startUtc));

    const found = await get(dates);
    expect(found.status).toBe(200);
    expect(found.headers.get('cache-control')).toBe('no-store');
    const data: DatesDTO = await found.json();
    expect(data).toMatchObject({ city, profileId: profile.id, timeZone: place.iana_zone, feed: { aiLine: null } });
    expect(data.feed?.windows.length).toBeGreaterThan(0);
    expect(Object.keys(data.feed!.windows[0]).sort()).toEqual([
      'endLocal', 'keepFree', 'localized_tone', 'startLocal', 'user_text', 'why',
    ]);
    for (const window of data.feed!.windows) {
      expect(window.localized_tone === 'Take care'
        ? [window.why, window.keepFree]
        : [window.keepFree, window.why]).toEqual([null, window.user_text]);
    }
    expect(JSON.stringify(data)).not.toMatch(/best months|ranking|evidence|convention|\bscore\b/i);
    dateWindows.push(data.feed?.windows);
  }
  expect(pradosh[0].length).toBeGreaterThan(0);
  expect(pradosh[0]).not.toEqual(pradosh[1]);
  expect(dateWindows[0]).not.toEqual(dateWindows[1]);

  const two = await get(dates + '&partner=' + asha.id);
  expect(two.status).toBe(200);
  expect(await two.json()).toMatchObject({ partnerId: asha.id, profileId: ravi.id });
  // Kabir is owned by a different synthetic account.
  const kabir = await pool.query("SELECT md5('fixture:profile:Kabirknown')::uuid AS id");
  expect((await get(dates + '&partner=' + kabir.rows[0].id)).status).toBe(404);
  expect((await get(dates + '&partner=' + ravi.id)).status).toBe(400);
  expect((await get(dates.replace('2027-01-21', '2028-01-15'))).status).toBe(400);
  expect((await get(dates.replace('2027-01-21', '2027-02-30'))).status).toBe(400);
  expect((await get(festivals.replace(month, '2026-13'))).status).toBe(400);
  await pool.query("UPDATE otp_challenges SET created_at=created_at-interval '31 seconds'");
  const identifier = 'asha@example.test';
  const sent = await call('otp/request', 'POST', { identifier, channel: 'email' }, '', 'development');
  expect(sent.status).toBe(202);
  const verified = await call('otp/verify', 'POST', {
    identifier, channel: 'email', code: mailbox.read('email', identifier), locale: 'en',
  }, '', 'development');
  expect(verified.status).toBe(200);
  const developmentAuth = verified.headers.get('set-cookie')!.split(';')[0];
  expect((await call('profiles/' + ravi.id + '/switch', 'POST', {}, developmentAuth, 'development')).status).toBe(200);
  const development = (path: string) => call(path, 'GET', undefined, developmentAuth, 'development');
  expect((await development(festivals + '&date=2026-12-03')).status).toBe(400);
  expect((await development(dates + '&date=2026-12-03')).status).toBe(400);
  const withoutApproval: DatesDTO = await (await development(dates)).json();
  expect(withoutApproval.feed).toEqual({ windows: [], aiLine: null });
  const lines: string[][] = [];
  const port: PhrasingPort = {
    async phrase(input) {
      const { sentences } = JSON.parse(input);
      lines.push(sentences);
      return { text: sentences.join(' '), attribution: '✦ AI' };
    },
  };
  const grant = (ai: boolean) => call('consents', 'POST',
    { adult: true, terms: true, birthDetails: true, consent_version: 'fixture-v1', ai }, auth);
  const reading = async () => (await call(dates, 'GET', undefined, auth, 'test', origin, '127.0.0.1', port)).json() as Promise<DatesDTO>;
  await grant(false);
  expect((await reading()).feed?.aiLine).toBeNull();
  expect(lines).toHaveLength(0);
  await grant(true);
  expect((await reading()).feed?.aiLine).toBeTruthy();
  expect(lines).toHaveLength(1);
  await grant(false);
  expect((await reading()).feed?.aiLine).toBeNull();
  expect(lines).toHaveLength(1);
  const food = await get(dates.replace('griha-pravesha', 'first-food'));
  expect(await food.json()).toMatchObject({ feed: { windows: [], aiLine: null } });
}, 30_000);

it('ranks GeoNames villages, aliases and foreign cities in public place search', async () => {
  const search = async (q: string) => {
    const response = await call('places?q=' + encodeURIComponent(q), 'GET', undefined, '');
    expect(response.status).toBe(200);
    return response.json();
  };
  const cases = [
    ['Hoskote', 'Hoskote, Hosakote, Bangalore Rural, Karnataka, India'],
    ['Hosakote', 'Hoskote, Hosakote, Bangalore Rural, Karnataka, India'],
    ['Mulbagal', 'Mulbagal, Kolar, Karnataka, India'],
    ['Mulbagalu', 'Mulbagal, Kolar, Karnataka, India'],
    ['Bangarpet', 'Bangarapet, Kolar, Karnataka, India'],
    ['Bangarapet', 'Bangarapet, Kolar, Karnataka, India'],
    ['Srinivaspur', 'Srinivaspur, Kolar, Karnataka, India'],
    ['Sidlaghatta', 'Sidlaghatta, Chikballapur, Karnataka, India'],
    ['Nandagudi', 'Nandagudi, Hosakote, Bangalore Rural, Karnataka, India'],
    ['Avati', 'Avati, Devanahalli, Bangalore Rural, Karnataka, India'],
    ['Avathi', 'Avati, Devanahalli, Bangalore Rural, Karnataka, India'],
    ['Pīplantri', 'Piplantri, Rajsamand, Rajasthan, India'],
    ['Kathmandu', 'Kathmandu, Bagmati, Nepal'],
    ['London', 'London, England, United Kingdom'],
    ['Dubai', 'Dubai, United Arab Emirates'],
    ['Singapore', 'Singapore'],
    ['Banglore', 'Bengaluru, Karnataka, India'],
    ['ಬೆಂಗಳೂರು', 'Bengaluru, Karnataka, India'],
    ['बेंगलुरु', 'Bengaluru, Karnataka, India'],
  ];
  for (const [query, label] of cases) {
    expect((await search(query))[0]?.label, query).toBe(label);
  }
  const [town, village] = await search('Hoskote');
  expect(town.id).not.toBe(village.id);
  expect(village.label).toContain('Mysore');
  expect(await search('Mawlynnong')).toEqual([]);
});

it('reuses seeded IDs and saves gazetteer and rounded pin locations on demand', async () => {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    for (const [id, city] of [
      [1277333, 'Bengaluru'], [1262321, 'Mysuru'], [1273294, 'Delhi'], [1275339, 'Mumbai'],
      [1264527, 'Chennai'], [1263780, 'Mangaluru'], [1270752, 'Kalaburagi'],
    ]) {
      const seed = (await db.query('SELECT id,iana_zone AS zone FROM places WHERE city=$1', [city])).rows[0];
      expect(await resolvePlace(db, undefined, { place: { geoname_id: id } })).toEqual(seed);
    }
    const location = await resolvePlace(db, undefined, { place: { geoname_id: 900000007 } });
    expect(location.zone).toBe('Asia/Kolkata');
    const stored = (await db.query('SELECT city,aliases,native_review FROM places WHERE id=$1', [location.id])).rows[0];
    expect(stored).toMatchObject({
      city: 'Nandagudi, Hosakote, Bangalore Rural, Karnataka, India',
      aliases: expect.arrayContaining(['Nandagudi', 'geonames:900000007']),
      native_review: 'pending',
    });
    const india = await resolvePlace(db, undefined, { place: { latitude: 13.154321, longitude: 77.92 } });
    const same = await resolvePlace(db, undefined, { place: { latitude: 13.154322, longitude: 77.92 } });
    expect(india).toEqual(same);
    expect(india.zone).toBe('Asia/Kolkata');
    expect((await resolvePlace(db, undefined, { place: { latitude: 51.51, longitude: -0.13 } })).zone).toBe('Europe/London');
    await expect(resolvePlace(db, undefined, { place: { latitude: 95, longitude: 0 } })).rejects.toThrow('invalid');
  } finally {
    await db.query('ROLLBACK');
    db.release();
  }
});

it('updates Home when one session switches among the five synthetic birth profiles', async () => {
  const { rows: [owner] } = await pool.query('INSERT INTO users DEFAULT VALUES RETURNING id');
  const token = randomBytes(32).toString('base64url');
  const auth = '__Host-bhava-consumer=' + token;
  const route = 'home?period=today&date=2026-12-07&lang=en';
  try {
    await pool.query(
      "INSERT INTO sessions(user_id,token_hash,expires_at) VALUES ($1,$2,now()+interval '1 day')",
      [owner.id, tokenHash(settings, token)],
    );
    const { rows: fixtures } = await pool.query<{ id: string; display_name: string }>(
      `INSERT INTO profiles(user_id,display_name,local_date,local_time,iana_zone,place_id,birth_instant,time_precision,relation)
       SELECT $1, f.name, f.dob::date, f.born::time, p.iana_zone, p.id,
         (f.dob::date + f.born::time) AT TIME ZONE p.iana_zone,
         (CASE WHEN f.name='Dev' THEN 'unknown' ELSE 'known' END)::birth_precision, 'other'
       FROM (VALUES
         ('Asha','1999-01-20','14:00','Bengaluru'), ('Ravi','1985-08-03','14:10','Mysuru'),
         ('Meera','2001-12-21','22:30','Delhi'), ('Kabir','1978-06-09','07:15','Mumbai'),
         ('Dev','1995-01-05','12:00','Chennai')
       ) AS f(name, dob, born, city)
       JOIN LATERAL (SELECT id, iana_zone FROM places WHERE city=f.city ORDER BY id LIMIT 1) p ON true
       RETURNING id, display_name`,
      [owner.id],
    );
    expect(fixtures).toHaveLength(5);
    const verdicts = new Set<string>();
    const readings = new Set<string>();
    for (const profile of fixtures) {
      expect((await call('profiles/' + profile.id + '/switch', 'POST', {}, auth)).status).toBe(200);
      const response = await call(route, 'GET', undefined, auth);
      expect(response.status).toBe(200);
      const dto = await response.json();
      expect(dto).toMatchObject({ profileId: profile.id, name: profile.display_name, feed: { verdict: expect.any(String) } });
      verdicts.add(dto.feed.verdict);
      readings.add(JSON.stringify([dto.city, dto.feed.today, dto.feed.nextStartDay, dto.feed.nextGoGently, dto.feed.dasha, dto.feed.weekDays]));
    }
    expect([...verdicts], 'each fixture has its own verdict').toHaveLength(5);
    expect([...readings], 'each fixture has its own city and timing content').toHaveLength(5);
    const family = await call(route + '&areas=family&topics=ChildStudy', 'GET', undefined, auth);
    expect(family.status).toBe(200);
    const familyDay = (await family.json()).feed.lifeArea;
    expect(familyDay.family).toHaveLength(fixtures.length);
    expect(new Set(familyDay.family.map((person: { id: string }) => person.id)))
      .toEqual(new Set(fixtures.map(person => person.id)));
    const invalidInterests = await call(route + '&areas=family&topics=Appraisal', 'GET', undefined, auth);
    expect(invalidInterests.status).toBe(400);

  } finally {
    await pool.query('DELETE FROM users WHERE id=$1', [owner.id]);
  }
}, 120000);

it('queues consumer export once, schedules account deletion, and revokes every session', async () => {
  const auth = await login('email', 'dev@example.test');
  const second = await login('phone', '+919000000005');
  expect((await call('requests', 'POST', { kind: 'other' }, auth)).status).toBe(400);
  expect((await call('requests', 'POST', { kind: 'export' }, '')).status).toBe(401);
  const responses = await Promise.all([
    call('requests', 'POST', { kind: 'export' }, auth),
    call('requests', 'POST', { kind: 'export' }, second),
  ]);
  expect(responses.map(response => response.status)).toEqual([202, 202]);
  const [first, retry] = await Promise.all(responses.map(response => response.json()));
  expect(retry).toEqual(first);
  expect(first).toEqual({ id: expect.any(String), status: 'pending' });

  const deleted = await call('requests', 'POST', { kind: 'delete' }, auth);
  expect(deleted.status).toBe(202);
  expect(deleted.headers.get('set-cookie')).toContain('Max-Age=0');
  const request = await deleted.json();
  const queue = await pool.query(
    'SELECT id,kind,status FROM data_requests WHERE id=ANY($1::uuid[])',
    [[first.id, request.id]],
  );
  expect(queue.rows).toHaveLength(2);
  expect(queue.rows).toEqual(expect.arrayContaining([
    { id: first.id, kind: 'export', status: 'pending' },
    { id: request.id, kind: 'delete', status: 'pending' },
  ]));
  expect((await call('session', 'GET', undefined, second)).status).toBe(401);
});

it('uses a five-second cooldown and a shorter request window for fixture phones', async () => {
  await pool.query('DELETE FROM otp_rate_limits');
  await pool.query("UPDATE otp_challenges SET created_at=now()-interval '31 seconds'");
  const request = (identifier = '9000000001', environment = 'test') =>
    call('otp/request', 'POST', { channel: 'phone', identifier }, '', environment, origin, '127.0.0.83');
  const first = await request();
  expect(first.status).toBe(202);
  expect((await first.json()).resend_after_seconds).toBe(5);
  const cooldown = await request();
  expect(cooldown.status).toBe(429);
  expect(Number(cooldown.headers.get('retry-after'))).toBeGreaterThan(0);
  expect(Number(cooldown.headers.get('retry-after'))).toBeLessThanOrEqual(5);

  for (let count = 2; count < 8; count++) {
    await pool.query("UPDATE otp_challenges SET created_at=now()-interval '6 seconds'");
    expect((await request()).status).toBe(202);
  }
  const blocked = await request();
  expect(blocked.status).toBe(429);
  const seconds = Number(blocked.headers.get('retry-after'));
  expect(seconds).toBeGreaterThan(5);
  expect(seconds).toBeLessThanOrEqual(300);
  expect(await blocked.json()).toMatchObject({ retry_after_seconds: seconds });

  for (let count = 0; count < 6; count++) expect((await request('+10000000000')).status).toBe(202);
  const ordinary = await request('+10000000000');
  expect(ordinary.status).toBe(429);
  expect(Number(ordinary.headers.get('retry-after'))).toBeLessThanOrEqual(600);

  await pool.query("UPDATE otp_rate_limits SET window_start=now()-interval '6 minutes'");
  await pool.query("UPDATE otp_challenges SET created_at=now()-interval '6 seconds'");
  expect((await request()).status).toBe(202);
  const development = await request('9000000001', 'development');
  expect(development.status).toBe(429);
  expect(Number(development.headers.get('retry-after'))).toBeGreaterThan(5);
});

it('renews the database and browser session on authenticated activity without reviving an expired session', async () => {
  const token = randomBytes(32).toString('base64url');
  const hash = tokenHash(settings, token);
  const auth = '__Host-bhava-consumer=' + token;
  await pool.query(`INSERT INTO sessions(user_id,token_hash,expires_at)
    VALUES (md5('fixture:user:Asha')::uuid,$1,now()+interval '1 minute')`, [hash]);
  for (const [route, status] of [['profiles', 200], ['unknown', 404], ['session?device=1', 200]] as const) {
    await pool.query("UPDATE sessions SET expires_at=now()+interval '1 minute' WHERE token_hash=$1", [hash]);
    const response = await call(route, 'GET', undefined, auth);
    expect(response.status).toBe(status);
    expect(response.headers.get('set-cookie')?.endsWith('; Max-Age=2592000')).toBe(true);
    const result = await pool.query(
      'SELECT extract(epoch FROM expires_at - clock_timestamp())::int AS remaining FROM sessions WHERE token_hash=$1', [hash],
    );
    expect(result.rows[0].remaining).toBeGreaterThan(2591990);
    expect(result.rows[0].remaining).toBeLessThanOrEqual(2592000);
    if (route.startsWith('session')) {
      expect(Date.parse((await response.json()).expires)).toBeGreaterThan(Date.now() + 2591990000);
    }
  }
  await pool.query("UPDATE sessions SET expires_at=now()-interval '1 second' WHERE token_hash=$1", [hash]);
  const expired = await call('session', 'GET', undefined, auth);
  expect(expired.status).toBe(401);
  expect(expired.headers.has('set-cookie')).toBe(false);
  const result = await pool.query('SELECT expires_at<=now() AS expired FROM sessions WHERE token_hash=$1', [hash]);
  expect(result.rows[0].expired).toBe(true);
});
