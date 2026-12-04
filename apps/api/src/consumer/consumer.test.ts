import type { PhrasingPort } from '@bhava360/ai';
import { randomBytes } from 'node:crypto';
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
import { buildNewClothes, type NewClothesDTO } from './new-clothes';
import type { PanchangDTO } from './panchang';
import type { DatesDTO } from './dates';
import type { FestivalsDTO } from './festivals';
import { run } from '../../../../packages/db/src/local';
import { consumer } from './api';
import { FixtureMailbox } from './otp';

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
  expect((await send('email', email)).status).toBe(429);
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
  for (let i = 0; i < 5; i++)
    expect(
      (await verify(code === '000000' ? '111111' : '000000', 'email', email))
        .status,
    ).toBe(401);
  expect((await verify(code, 'email', email)).status).toBe(401);
  await pool.query(
    "UPDATE otp_challenges SET created_at=created_at-interval '31 seconds'",
  );
  await send('email', email);
  await pool.query(
    'UPDATE otp_challenges SET expires_at=now() WHERE consumed_at IS NULL',
  );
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
  expect(records).toHaveLength(6);
  expect(records[0]).toMatchObject({
    version: 'fixture-v1',
    recorded_at: expect.any(String),
  });
  const asha = {
    display_name: 'Asha',
    relation: 'self',
    local_date: '1992-03-12',
    local_time: '05:40',
    time_precision: 'known',
    place_id: (await places('Bengaluru')).id,
  };
  const created = await (await call('profiles', 'POST', asha)).json();
  expect(created.birth_instant).toBe('1992-03-12T00:10:00.000Z');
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
  await call('logout', 'POST', {}, cookie);
  expect((await call('session')).status).toBe(401);
  expect((await call('session', 'GET', undefined, second)).status).toBe(200);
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
  await pool.query(
    "UPDATE feature_flags SET value='false' WHERE key='module.vedic' AND environment='development'",
  );
  expect((await (await get(route)).json()).feed).toBeNull();
}, 30000);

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
      windows: { brahma: expected.windows?.brahma, abhijit: expected.windows?.abhijit,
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
  expect((await get('brands?category=bikes')).status).toBe(400);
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
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(await response.json()).toMatchObject({
    profileId: asha.id, category: 'mobiles', feed: { birthStar: 'Shatabhisha', aiLine: null },
  });
});

it('serves four live New clothes days for the selected profile without clothing advice', async () => {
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
      await expect(buildNewClothes(input, 'en', new Set(), true, 'production', date)).resolves.toMatchObject({ localDate: date, unavailableDay: false });
    }
    const response = await get(path);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const data: NewClothesDTO = await response.json();
    expect(data).toMatchObject({ profileId: profile.id, city, timeZone: place.iana_zone, localDate: date, unavailableDay: false });
    const feed = data.feed!;
    results.push(feed);
    expect(feed.verdict).toBeNull();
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
    expect(JSON.stringify(feed)).not.toMatch(/good day|maybe wear|supportive|ruleId|convention|readingId|evidence/i);
  }
  expect(results[0].day.sunriseUtc).not.toBe(results[1].day.sunriseUtc);
  expect(results[0].upcoming[0].facts?.windows?.abhijit).not.toEqual(results[1].upcoming[0].facts?.windows?.abhijit);
  expect(await (await get('new-clothes?date=' + date)).json()).toMatchObject({ localDate: date, unavailableDay: false });
  expect(await (await get('new-clothes?date=' + date + '&day=2026-02-30')).json()).toMatchObject({ localDate: date, unavailableDay: true });
  expect(await (await get('new-clothes?date=' + date + '&day=9999-12-31')).json()).toMatchObject({ localDate: date, unavailableDay: true });
  expect(phrase).not.toHaveBeenCalled();
}, 15000);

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
    }).festivals).flat().map(({ id, date, startUtc, endUtc }) => ({ id, date, startUtc, ...(endUtc && { endUtc }) }));
    expect(monthData.feed?.festivals).toEqual(expected);
    pradosh.push(expected.filter(event => event.id === 'pradosh').map(event => event.startUtc));

    const found = await get(dates);
    expect(found.status).toBe(200);
    expect(found.headers.get('cache-control')).toBe('no-store');
    const data: DatesDTO = await found.json();
    expect(data).toMatchObject({ city, profileId: profile.id, timeZone: place.iana_zone, feed: { aiLine: null } });
    expect(data.feed?.windows.length).toBeGreaterThan(0);
    expect(Object.keys(data.feed!.windows[0]).sort()).toEqual(['endLocal', 'localized_tone', 'startLocal', 'user_text']);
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
