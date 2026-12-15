import { execFileSync, spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { randomBytes } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer, type AddressInfo } from 'node:net';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Pool } from 'pg';
import { TOTP } from 'otpauth';
import EmbeddedPostgres from 'embedded-postgres';
import { it, expect, beforeAll, beforeEach, afterAll, describe, vi } from 'vitest';
import { run } from '../../../../packages/db/src/local';
import { consumer } from '../consumer/api';
import { FixtureMailbox } from '../consumer/otp';
import { admin } from './api';
import { hashPassword, type Context } from './security';
import { allowed, policy, reads, roles, type Action } from './policy';
import { knowledge, validateRemedy } from './kb';
import spec from '../../../../openapi/admin.json';

const ctx: Context = {
  environment: 'test',
  origin: 'https://admin.example.test',
  publicOrigin: 'https://web.example.test',
  secret: randomBytes(32).toString('hex'),
};
const password = randomBytes(24).toString('hex');
let server: EmbeddedPostgres, pool: Pool;
type Jar = { cookies: Record<string, string>; csrf: string };
const empty = (): Jar => ({ cookies: {}, csrf: '' });
const jars: Record<string, Jar> = {};
async function call(
  jar: Jar,
  route: string,
  body?: object,
  context = ctx,
  overrides: Record<string, string> = {},
) {
  const req = new Request(ctx.origin + '/staff/' + route, {
    method: body ? 'POST' : 'GET',
    headers: {
      origin: ctx.origin,
      'content-type': 'application/json',
      cookie: Object.values(jar.cookies).join('; '),
      'x-staff-csrf': jar.csrf,
      ...overrides,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const res = await admin(req, pool, context);
  for (const line of res.headers.getSetCookie()) {
    const pair = line.split(';')[0];
    jar.cookies[pair.split('=')[0]] = pair;
  }
  return res;
}
async function signIn(email: string) {
  const jar = empty();
  const first = await call(jar, 'login', { email, password });
  expect(first.status).toBe(200);
  const { enrollment_secret } = await first.json();
  expect(enrollment_secret).toBeTypeOf('string');
  expect((await call(jar, 'dashboard')).status).toBe(401);
  const authenticator = new TOTP({ secret: enrollment_secret });
  if (email === 'owner@example.test') {
    const timestamp = Date.now();
    const nearby = new Set([-2, -1, 0, 1, 2].map(offset =>
      authenticator.generate({ timestamp: timestamp + offset * 30000 })));
    let wrongCode: string;
    do {
      wrongCode = String(randomBytes(4).readUInt32BE() % 1000000).padStart(6, '0');
    } while (nearby.has(wrongCode));
    const rejection = await call(jar, 'verify', { code: wrongCode });
    expect(rejection.status).toBe(401);
    expect(await rejection.json()).toEqual({ error: 'Verification failed' });
    const log = JSON.stringify((await pool.query('SELECT * FROM audit_log')).rows);
    expect(log.includes(JSON.stringify(wrongCode))).toBe(false);
    expect(log.includes(email)).toBe(false);
  }
  const code = authenticator.generate();
  const verified = await call(jar, 'verify', { code });
  expect(verified.status).toBe(200);
  const reply = await verified.json();
  expect(reply.recovery_codes).toHaveLength(8);
  jar.csrf = reply.csrf;
  return jar;
}
beforeAll(async () => {
  const sock = createServer();
  await new Promise<void>((r) => sock.listen(0, '127.0.0.1', r));
  const port = (sock.address() as AddressInfo).port;
  await new Promise<void>((r) => sock.close(() => r()));
  const dir = await mkdtemp(join(tmpdir(), 'staff-db-')),
    key = randomBytes(16).toString('hex');
  server = new EmbeddedPostgres({
    databaseDir: dir,
    user: 'postgres',
    password: key,
    port,
    persistent: false,
    postgresFlags: ['-c', 'listen_addresses=127.0.0.1', '-k', dir],
    autoRehydrateSymlinks: true,
    onLog: () => {},
  });
  await server.initialise();
  await server.start();
  const url = `postgres://postgres:${key}@127.0.0.1:${port}/postgres`;
  await run('up', url);
  await run('seed', url, 'test');
  pool = new Pool({ connectionString: url });
  const provision = () =>
    execFileSync(
      process.execPath,
      ['node_modules/tsx/dist/cli.mjs', 'src/bootstrap-owner.ts'],
      {
        cwd: resolve('packages/db'),
        env: {
          ...process.env,
          DATABASE_URL: url,
          ADMIN_BOOTSTRAP_OWNER_EMAIL: 'owner@example.test',
          ADMIN_BOOTSTRAP_PASSWORD: password,
        },
        stdio: 'pipe',
      },
    );
  provision();
  expect(provision).toThrow();
  await pool.query(
    "UPDATE staff_users SET password_hash=$1 WHERE role<>'owner'",
    [await hashPassword(password)],
  );
  for (const [role, email] of Object.entries({
    owner: 'owner',
    admin: 'admin',
    'astrologer-reviewer': 'reviewer',
    'native-language reviewer': 'kn-reviewer',
    tester: 'tester',
    support: 'support',
  })) {
    jars[role] = await signIn(email + '@example.test');
    expect((await call(jars[role], 'dashboard')).status).toBe(200);
  }
}, 30000);
afterAll(async () => {
  await pool?.end();
  await server?.stop();
});

describe('flags set job', () => {
  const keys = ['module.numerology', 'module.western'];
  const assignments = keys.map(key => key + '=on').join(',');
  const preview = keys.map(key => ({ key, current: false, target: true }));
  const testEnvironment = 'test';
  const flagEnvironments = [
    ['test', 'development'],
    ['development', 'development'],
    ['staging', 'staging'],
    ['production', 'production'],
  ];
  const flags = async () => (await pool.query(
    'SELECT key, environment, value, xmin::text AS version FROM feature_flags WHERE key=ANY($1) ORDER BY key, environment',
    [keys],
  )).rows;
  const events = async () => (await pool.query(
    "SELECT id, actor_id, role, previous_value, new_value FROM audit_log WHERE action='flags/change' AND new_value->>'key'=ANY($1) ORDER BY new_value->>'key', id",
    [keys],
  )).rows;
  const job = (args: string[] = [], set = assignments, environment = testEnvironment) => spawnSync(
    process.execPath, ['--import', 'tsx', 'apps/api/scripts/flags-set-job.ts', '--set', set, ...args],
    {
      encoding: 'utf8',
      timeout: 30000,
      env: { ...process.env, APP_ENV: environment, DATABASE_URL: pool.options.connectionString },
    },
  );

  beforeEach(async () => {
    await pool.query(
      "UPDATE feature_flags SET value='false' WHERE key=ANY($1)",
      [keys],
    );
  });

  it.each(flagEnvironments)('previews %s flags in %s without writes', async (environment, expectedEnvironment) => {
    const before = await flags();
    const auditBefore = await events();
    for (const args of [[], ['--dry-run']]) {
      const result = job(args, assignments, environment);
      expect(result.status, result.stderr).toBe(0);
      expect(JSON.parse(result.stdout)).toEqual(preview.map(flag => ({ ...flag, environment: expectedEnvironment })));
    }
    expect(await flags()).toEqual(before);
    expect(await events()).toEqual(auditBefore);
  });

  it.each(flagEnvironments)('applies %s flags in %s and audits before and after values', async (environment, expectedEnvironment) => {
    const before = await flags();
    const auditBefore = await events();
    const { rows: [owner] } = await pool.query("SELECT id FROM staff_users WHERE role='owner'");
    const result = job(['--apply'], assignments, environment);
    expect(result.status, result.stderr).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual(preview);

    const after = await flags();
    expect(after.filter(row => row.environment !== expectedEnvironment))
      .toEqual(before.filter(row => row.environment !== expectedEnvironment));
    expect(after.filter(row => row.environment === expectedEnvironment).map(row => row.value))
      .toEqual([true, true]);
    const earlierIds = new Set(auditBefore.map(event => event.id));
    expect((await events()).filter(event => !earlierIds.has(event.id))).toEqual(keys.map(key => ({
      id: expect.any(String),
      actor_id: owner.id,
      role: 'owner',
      previous_value: { environment: expectedEnvironment, key, value: false },
      new_value: { environment: expectedEnvironment, key, value: true },
    })));
  });

  it('refuses unknown and out-of-scope keys before writing any flags', async () => {
    const before = await flags();
    const auditBefore = await events();
    for (const key of ['module.unknown', 'module.tarot']) {
      const result = job(['--apply'], 'module.numerology=on,' + key + '=on');
      expect(result.status).toBe(1);
      expect(result.stdout).toBe('');
    }
    expect(await flags()).toEqual(before);
    expect(await events()).toEqual(auditBefore);
  });

  it('rolls back when an allow-listed flag row is missing', async () => {
    const { rows: [missing] } = await pool.query(
      "DELETE FROM feature_flags WHERE environment='development' AND key='module.western' RETURNING id, environment, key, value",
    );
    try {
      const before = await flags();
      const auditBefore = await events();
      expect(job().status).toBe(1);
      expect(job(['--apply']).status).toBe(1);
      expect(await flags()).toEqual(before);
      expect(await events()).toEqual(auditBefore);
    } finally {
      await pool.query('INSERT INTO feature_flags(id, environment, key, value) VALUES ($1,$2,$3,$4)',
        [missing.id, missing.environment, missing.key, JSON.stringify(missing.value)]);
    }
  });

  it('requires APP_ENV', () => {
    expect(job(['--apply'], assignments, '').status).toBe(1);
  });

  it('leaves both rows and the audit log unchanged on a second apply', async () => {
    const first = job(['--apply']);
    expect(first.status, first.stderr).toBe(0);
    const before = await flags();
    const auditBefore = await events();
    const second = job(['--apply']);
    expect(second.status, second.stderr).toBe(0);
    expect(JSON.parse(second.stdout)).toEqual(keys.map(key => ({ key, current: true, target: true })));
    expect(await flags()).toEqual(before);
    expect(await events()).toEqual(auditBefore);
  });
});

it('runs the operator job against an empty catalogue and appends one undoable approval', async () => {
  const key = 'western.transits.natal-contact-opposition';
  const withoutCopy = 'vedic.yogas.activation';
  const dir = await mkdtemp(join(tmpdir(), 'kb-approval-job-'));
  const list = join(dir, 'ids.txt');
  const { rows: [owner] } = await pool.query("SELECT id FROM staff_users WHERE role='owner'");
  const audit = async () => (await pool.query(
    "SELECT id, actor_id, role, new_value FROM audit_log WHERE action='kb/bulk-approve' ORDER BY id",
  )).rows;
  const catalogue = async () => (await pool.query(
    'SELECT rule_key, state, source_path FROM rule_catalogue ORDER BY rule_key',
  )).rows;
  const job = (...args: string[]) => spawnSync(
    process.execPath, ['--import', 'tsx', 'apps/api/scripts/kb-bulk-approve-job.ts', '--list', list, ...args],
    {
      encoding: 'utf8',
      timeout: 30000,
      env: { ...process.env, APP_ENV: 'test', DATABASE_URL: pool.options.connectionString },
    },
  );
  const dryRun = () => {
    const result = job();
    expect(result.status, result.stderr).toBe(0);
    expect(result.stderr).toBe('');
    return JSON.parse(result.stdout);
  };
  const refuseApply = async () => {
    const rows = await catalogue();
    const events = await audit();
    const rejected = job('--apply');
    expect(rejected.status, rejected.stderr).toBe(3);
    expect(rejected.stderr).toBe('Approval refused (409).\n');
    expect(rejected.stdout).toBe('');
    expect(await catalogue()).toEqual(rows);
    expect(await audit()).toEqual(events);
  };

  try {
    const before = await audit();
    expect(await catalogue()).toEqual([]);
    await writeFile(list, await readFile('apps/api/approvals/2026-12-06-jyoti-tier1.txt'));
    expect(dryRun()).toEqual({
      idsInList: 873, idsKnownToKb: 873, idsUnknownToKb: 0, idsWithoutRow: 873,
      idsDraftRow: 0, idsOtherStateRow: 0, idsAlreadyApproved: 0, idsWouldChange: 873,
      firstUnknownIds: [],
    });
    expect(await catalogue()).toEqual([]);
    expect(await audit()).toEqual(before);

    const unknown = Array.from({ length: 11 }, (_, i) => 'fixture.unknown-' + i);
    await writeFile(list, [key, ...unknown].join('\n'));
    expect(dryRun()).toEqual({
      idsInList: 12, idsKnownToKb: 1, idsUnknownToKb: 11, idsWithoutRow: 12,
      idsDraftRow: 0, idsOtherStateRow: 0, idsAlreadyApproved: 0, idsWouldChange: 1,
      firstUnknownIds: unknown.slice(0, 10),
    });
    await refuseApply();

    const otherState = 'western.transits.natal-contact-conjunction';
    await pool.query(
      "INSERT INTO rule_catalogue(rule_key,source_path,state) VALUES($1,$2,'in_review')",
      [otherState, knowledge().get(otherState)?.path],
    );
    await writeFile(list, [key, otherState].join('\n'));
    await refuseApply();
    await pool.query('DELETE FROM rule_catalogue WHERE rule_key=$1', [otherState]);

    expect(knowledge().has(withoutCopy)).toBe(false);
    const ids = [key, withoutCopy].join('\n');
    await writeFile(list, ids);
    const applied = job('--apply');
    expect(applied.status, applied.stderr).toBe(0);
    expect(applied.stderr).toBe('');
    const { auditId } = JSON.parse(applied.stdout);
    expect(JSON.parse(applied.stdout)).toEqual({ approved: 2, auditId: expect.any(String) });
    const approved = [
      { rule_key: withoutCopy, state: 'approved', source_path: 'vedic/yogas/activation.yaml' },
      { rule_key: key, state: 'approved', source_path: knowledge().get(key)?.path },
    ];
    expect(await catalogue()).toEqual(approved);
    const after = await audit();
    expect(after).toHaveLength(before.length + 1);
    expect(after.find(event => event.id === auditId)).toEqual({
      id: auditId, actor_id: owner.id, role: 'owner',
      new_value: {
        list_digest: expect.any(String),
        before: expect.arrayContaining([key, withoutCopy].map(key => ({
          key, state: 'draft', version: expect.any(String),
        }))),
      },
    });

    expect(dryRun()).toEqual({
      idsInList: 2, idsKnownToKb: 2, idsUnknownToKb: 0, idsWithoutRow: 0,
      idsDraftRow: 0, idsOtherStateRow: 2, idsAlreadyApproved: 2, idsWouldChange: 0,
      firstUnknownIds: [],
    });
    await refuseApply();

    expect((await call(jars.owner, 'kb/bulk-approve', { ids, mode: 'undo' })).status).toBe(200);
    expect(await catalogue()).toEqual(approved.map(row => ({ ...row, state: 'draft' })));
    expect(dryRun()).toEqual({
      idsInList: 2, idsKnownToKb: 2, idsUnknownToKb: 0, idsWithoutRow: 0,
      idsDraftRow: 2, idsOtherStateRow: 0, idsAlreadyApproved: 0, idsWouldChange: 2,
      firstUnknownIds: [],
    });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 120000);

it('keeps consumer OTP, consumer sessions and staff credentials separate', async () => {
  const mailbox = new FixtureMailbox(),
    settings = {
      environment: 'test',
      secret: randomBytes(32).toString('hex'),
      apiOrigin: ctx.publicOrigin,
      webOrigin: ctx.publicOrigin,
      delivery: mailbox,
    };
  const send = (path: string, body: object) =>
    consumer(
      new Request(ctx.publicOrigin + '/consumer/otp/' + path, {
        method: 'POST',
        headers: {
          host: new URL(ctx.publicOrigin).host,
          origin: ctx.publicOrigin,
        },
        body: JSON.stringify(body),
      }),
      pool,
      settings,
    );
  const identifier = 'asha@example.test',
    channel = 'email';
  expect((await send('request', { identifier, channel })).status).toBe(202);
  const code = mailbox.read(channel, identifier);
  const verified = await send('verify', { identifier, channel, code });
  expect(verified.status).toBe(200);
  const header = verified.headers.get('set-cookie')!.split(';')[0];
  const jar = empty();
  jar.cookies.consumer = header;
  expect((await call(jar, 'verify', { code })).status).toBe(401);
  expect((await call(jar, 'dashboard')).status).toBe(401);
  jar.cookies.consumer = header.replace(
    '__Host-bhava-consumer',
    '__Host-bhava-staff',
  );
  expect((await call(jar, 'dashboard')).status).toBe(401);
  expect((await pool.query('SELECT id FROM staff_sessions')).rowCount).toBe(6);
  expect(
    (
      await call(jars.owner, 'dashboard', undefined, ctx, {
        origin: ctx.publicOrigin,
      })
    ).status,
  ).toBe(403);
  expect(
    (
      await call(jars.owner, 'dashboard', undefined, {
        ...ctx,
        country: 'changed',
      })
    ).status,
  ).toBe(401);
  expect(
    (
      await call(jars.owner, 'recovery/rotate', {}, ctx, {
        'x-staff-csrf': 'invalid',
      })
    ).status,
  ).toBe(403);
});
it('accepts the admin host and the configured API host while enforcing the admin origin', async () => {
  const apiOrigin = 'https://api.example.test';
  const renderUrl = 'https://api-render.example.test';
  const dashboard = (host: string, origin = ctx.origin) =>
    call(jars.owner, 'dashboard', undefined, ctx, { host, origin });

  vi.stubEnv('API_ORIGIN', apiOrigin);
  vi.stubEnv('RENDER_EXTERNAL_URL', renderUrl);
  try {
    expect((await dashboard(new URL(ctx.origin).host)).status).toBe(200);
    expect((await dashboard(new URL(apiOrigin).host)).status).toBe(200);
    expect((await dashboard(new URL(apiOrigin).host, ctx.publicOrigin)).status).toBe(403);
    expect((await dashboard('foreign.example.test')).status).toBe(403);
    expect((await dashboard(new URL(renderUrl).host)).status).toBe(403);

    vi.stubEnv('API_ORIGIN', undefined);
    expect((await dashboard(new URL(renderUrl).host)).status).toBe(200);
    expect((await dashboard(new URL(apiOrigin).host)).status).toBe(403);
  } finally {
    vi.unstubAllEnvs();
  }
});
it('lists staff access for operations roles without disclosing credential material', async () => {
  const response = await call(jars.owner, 'staff/role');
  expect(response.status).toBe(200);
  const directory = await response.json();
  expect(directory).toEqual(expect.arrayContaining([
    expect.objectContaining({ role: 'owner', enrolled: true, last_active: expect.any(String) }),
  ]));
  for (const member of directory) {
    expect(Object.keys(member).sort()).toEqual(['assigned_locale', 'enrolled', 'id', 'last_active', 'role']);
  }
  expect((await call(jars.tester, 'staff/role')).status).toBe(403);
});

it('returns KB review metadata without exposing copy or another reviewer locale', async () => {
  const key = 'fixture.admin.review';
  await pool.query(
    "INSERT INTO rule_catalogue(rule_key,source_path,state,draft_patch) VALUES($1,$2,'draft',$3)",
    [key, 'fixture/review.yaml', JSON.stringify({ topic: 'fixture', user_text: { en: 'Synthetic copy', hi: 'परीक्षण' } })],
  );
  try {
    const owner = await call(jars.owner, 'kb?view=review');
    expect(owner.status).toBe(200);
    expect((await owner.json()).find((row: { id: string }) => row.id === key)).toEqual({
      id: key, state: 'draft', topic: 'fixture', tier: null,
      languages: { en: true, kn: false, hi: true },
    });
    const reviewer = await call(jars['native-language reviewer'], 'kb?view=review');
    expect(reviewer.status).toBe(200);
    expect((await reviewer.json()).find((row: { id: string }) => row.id === key)).toEqual({
      id: key, state: 'draft', topic: 'fixture', tier: null, languages: { kn: false },
    });
  } finally {
    await pool.query('DELETE FROM rule_catalogue WHERE rule_key=$1', [key]);
  }
});

it('enforces role restrictions on every protected route before processing input', async () => {
  for (const role of roles) {
    for (const op of Object.keys(policy) as Action[]) {
      // The internal bulk route is covered below without changing the checked-in API spec.
      if (op !== 'kb/bulk-approve') expect(Object.hasOwn(spec.paths, '/staff/' + op)).toBe(true);
      if (!allowed(op, role))
        expect(
          (await call(jars[role], op, reads.has(op) ? undefined : {})).status,
          role + ' ' + op,
        ).toBe(403);
    }
    expect((await call(jars[role], 'impersonate', {})).status).toBe(404);
  }
  expect((await call(jars.tester, 'users')).status).toBe(403);
  expect((await call(jars.support, 'users')).status).toBe(200);
  const entries = await (await call(jars.owner, 'settings')).json();
  expect(entries.length).toBeGreaterThan(3);
  for (const value of entries)
    expect(Object.keys(value).sort()).toEqual(['name', 'present']);
  expect(
    (
      await call(jars['native-language reviewer'], 'copy', {
        locale: 'hi',
        key: 'footer',
        text: 'test',
      })
    ).status,
  ).toBe(403);
});
it('requires an audited reason for sensitive access and scopes inspections and exports', async () => {
  const p = (
    await pool.query(
      "SELECT * FROM profiles WHERE display_name='Dev' AND time_precision='unknown'",
    )
  ).rows[0];
  const fixture = await (
    await call(jars.tester, 'inspector', { id: p.id })
  ).json();
  expect(fixture.user_saw).toBeNull();
  const { rows: [ravi] } = await pool.query("SELECT id FROM profiles WHERE display_name='Ravi'");
  const ask = { id: ravi.id, askQuestion: 'Career', date: '2026-12-14' };
  expect((await call(jars.tester, 'inspector', ask)).status).toBe(403);
  expect((await call(jars.support, 'inspector', ask)).status).toBe(403);
  const preview = await (await call(jars.admin, 'inspector', ask)).json();
  expect(preview.ask_preview.text).toEqual(expect.any(String));
  expect(preview.staff_evidence.rule_chains.length).toBeGreaterThan(0);
  const { rows: [asha] } = await pool.query("SELECT id FROM profiles WHERE display_name='Asha'");
  const car = { id: asha.id, carBrand: 'toyota' };
  expect((await call(jars.tester, 'inspector', car)).status).toBe(403);
  expect((await call(jars.support, 'inspector', car)).status).toBe(403);
  const carPreview = await (await call(jars.admin, 'inspector', car)).json();
  expect(carPreview.reading).toMatchObject({
    name: 'Toyota', sound: 'To', star: 'Uttara Phalguni', pada: 2, sign: 'Virgo',
  });
  expect(carPreview.trace).toContain('First sound To → Uttara Phalguni, pada 2, Virgo. Star lord: Sun.');
  expect(carPreview.trace).toContainEqual(expect.stringMatching(/^Whole-sign fallback: house \d+\./));
  expect(carPreview.comfortTrace).toContainEqual(expect.stringMatching(/^D16 core gate|^D16 gate/));
  const boundary = await (await call(jars.tester, 'inspector', {
    ...ask, id: asha.id, askQuestion: 'Can you diagnose my symptoms?',
  })).json();
  expect(boundary.ask_preview.text).toContain('qualified clinician');
  expect(boundary.staff_evidence.rule_chains).toEqual([]);

  expect(fixture.staff_evidence).toMatchObject({
    engine: 'not_built',
    matching_points: null,
    lagna_facts: 'withheld',
  });
  const other = (
    await pool.query(
      `INSERT INTO profiles(user_id,display_name,birth_instant,local_date,local_time,iana_zone,place_id,time_precision,relation)
    SELECT user_id,display_name,birth_instant,local_date,local_time,iana_zone,place_id,time_precision,relation FROM profiles WHERE id=$1 RETURNING id`,
      [p.id],
    )
  ).rows[0];
  expect((await call(jars.tester, 'inspector', { id: other.id })).status).toBe(
    403,
  );
  for (const action of ['inspector', 'unmask']) {
    const input = { id: other.id, field: 'birth_instant' };
    expect((await call(jars.support, action, input)).status).toBe(400);
    expect(
      (
        await call(jars.support, action, {
          ...input,
          reason: 'Verify reported profile discrepancy',
        })
      ).status,
    ).toBe(200);
    const log = await (
      await call(jars.support, 'audit?action=' + action)
    ).json();
    expect(
      log.some(
        (r: { opaque_target_id: string }) => r.opaque_target_id === other.id,
      ),
    ).toBe(true);
  }
  expect(
    (
      await pool.query(
        'SELECT id FROM inspector_access_log WHERE opaque_profile_id=$1',
        [other.id],
      )
    ).rowCount,
  ).toBe(1);
  const flags = await (
    await call(jars.owner, 'flags?environment=development')
  ).json();
  expect(
    flags.find((f: { key: string }) => f.key === 'modern_outer').value,
  ).toBe(false);
});
it('provides flag write authorization only to verified owners and admins', async () => {
  const anonymous = await call(empty(), 'flags');
  expect(anonymous.status).toBe(401);
  expect(anonymous.headers.has('X-Staff-CSRF')).toBe(false);

  for (const role of ['owner', 'admin', 'tester']) {
    const listing = await call(jars[role], 'flags', undefined, ctx, { 'x-staff-csrf': '' });
    expect(listing.status).toBe(200);
    expect(listing.headers.get('X-Staff-Flags-Environment')).toBe('development');
    expect(listing.headers.get('cache-control')).toBe('no-store');
    if (role === 'tester') {
      expect(listing.headers.has('X-Staff-CSRF')).toBe(false);
    } else {
      expect(listing.headers.get('X-Staff-CSRF') === jars[role].csrf).toBe(true);
    }
  }
});
it('toggles both module flags without approval outside production', async () => {
  const owner = jars.owner;
  for (const key of ['module.numerology', 'module.western']) {
    const before = (await (await call(owner, 'flags')).json()).find((row: { key: string }) => row.key === key);
    const payload = { key, value: !before.value, environment: 'development' };
    expect((await call(jars.tester, 'flags/change', payload)).status).toBe(403);
    expect(await (await call(owner, 'flags/change', payload)).json()).toEqual(payload);
    expect((await (await call(owner, 'flags')).json())).toContainEqual({ key, value: payload.value });
    expect((await call(owner, 'flags/change', { ...payload, value: before.value })).status).toBe(200);
  }
});

it('validates overlays, publishes only as owner and requires a scoped revert approval', async () => {
  const entry = 'vedic.yogas.harsha',
    params = { entry, state: 'validated' };
  const publicCopy = () =>
    consumer(
      new Request(ctx.publicOrigin + '/consumer/rule-copy?entry=' + entry, {
        headers: { host: new URL(ctx.publicOrigin).host },
      }),
      pool,
      {
        environment: 'test',
        apiOrigin: ctx.publicOrigin,
        webOrigin: ctx.publicOrigin,
        secret: ctx.secret,
        delivery: new FixtureMailbox(),
      },
    );
  expect((await publicCopy()).status).toBe(404);
  for (const state of ['in_review', 'validated']) {
    const res = await call(jars['astrologer-reviewer'], 'kb/transition', {
      entry,
      state,
    });
    expect(res.status, await res.text()).toBe(200);
  }
  expect(
    (await call(jars.admin, 'kb/transition', { entry, state: 'approved' }))
      .status,
  ).toBe(403);
  expect(
    (await call(jars.owner, 'kb/transition', { entry, state: 'approved' }))
      .status,
  ).toBe(200);
  expect(Object.keys(await (await publicCopy()).json())).toEqual(['text']);
  const approved = await (
    await call(jars.owner, 'approvals', {
      operation: 'kb/revert',
      parameters: params,
    })
  ).json();
  expect(
    (
      await call(jars.admin, 'kb/transition', {
        ...params,
        approval: approved.id,
      })
    ).status,
  ).toBe(200);
  expect((await publicCopy()).status).toBe(404);
  const saturn = (await (await call(jars.owner, 'remedies')).json()).find(
    (r: { entry: string }) => r.entry === 'remedies.conduct.saturn',
  );
  expect(saturn.remedy.cost).toBe('free');
  for (const patch of [
    { cost: 'paid' },
    { optional: false },
    { user_text: { en: 'You must buy a gemstone' } },
  ]) {
    expect(() => validateRemedy({ ...saturn.remedy, ...patch })).toThrow();
  }
});

it('binds owner go-aheads to exact targets, consumes them once and audits hard-delete completion', async () => {
  const params = {
    environment: 'production',
    key: 'module.tarot',
    value: true,
  };
  expect((await call(jars.admin, 'flags/change', params)).status).toBe(403);
  const grant = await (
    await call(jars.owner, 'approvals', {
      operation: 'flags/change',
      parameters: params,
    })
  ).json();
  expect(
    (
      await call(jars.admin, 'flags/change', {
        ...params,
        value: false,
        approval: grant.id,
      })
    ).status,
  ).toBe(403);
  expect(
    (await call(jars.admin, 'flags/change', { ...params, approval: grant.id }))
      .status,
  ).toBe(200);
  expect(
    (await call(jars.owner, 'flags/change', { ...params, approval: grant.id }))
      .status,
  ).toBe(403);
  const user = (
    await pool.query(
      "SELECT user_id FROM profiles WHERE display_name='Kabir' LIMIT 1",
    )
  ).rows[0];
  const intake = await (
    await call(jars.support, 'requests/intake', {
      kind: 'delete',
      user_id: user.user_id,
    })
  ).json();
  expect(
    (await call(jars.admin, 'requests/complete', { id: intake.id })).status,
  ).toBe(403);
  const approval = await (
    await call(jars.owner, 'approvals', {
      operation: 'requests/complete',
      parameters: { id: intake.id },
    })
  ).json();
  expect(
    (
      await call(jars.admin, 'requests/complete', {
        id: intake.id,
        approval: approval.id,
      })
    ).status,
  ).toBe(200);
  expect(
    (
      await pool.query('SELECT id FROM profiles WHERE user_id=$1', [
        user.user_id,
      ])
    ).rowCount,
  ).toBe(0);
  expect(
    (
      await pool.query(
        "SELECT id FROM audit_log WHERE action='requests/complete' AND opaque_target_id=$1",
        [intake.id],
      )
    ).rowCount,
  ).toBe(1);
});
it('reviews assigned locale only and runs template deliveries locally', async () => {
  const native = jars['native-language reviewer'];
  const kn = await (
    await call(native, 'notifications/edit', {
      key: 'reflection',
      locale: 'kn',
      text: 'ನಿಮ್ಮ ಆಯ್ಕೆಗಳನ್ನು ಪರಿಶೀಲಿಸಿ',
    })
  ).json();
  expect(kn.state).toBe('pending');
  const hi = await (
    await call(jars.admin, 'notifications/edit', {
      key: 'reflection',
      locale: 'hi',
      text: 'अपने विकल्पों की समीक्षा करें',
    })
  ).json();
  expect(
    (await call(native, 'native/review', { id: hi.id, state: 'approved' }))
      .status,
  ).toBe(403);
  expect(
    (await call(native, 'native/review', { id: kn.id, state: 'approved' }))
      .status,
  ).toBe(200);
  expect(
    (await call(jars.owner, 'native/review', { id: hi.id, state: 'approved' }))
      .status,
  ).toBe(200);
  const n = await (
    await call(jars.owner, 'notifications/edit', {
      key: 'reflection',
      locale: 'en',
      text: 'You can review your choices.',
    })
  ).json();
  expect(
    (await call(jars.tester, 'notifications/test', { id: n.id })).status,
  ).toBe(200);
  expect((await call(jars.support, 'notifications')).status).toBe(200);
  expect(
    (
      await call(jars.admin, 'copy', {
        key: 'Privacy',
        locale: 'en',
        text: 'example',
      })
    ).status,
  ).toBe(400);
});
it('blocks test adapters even with a fully verified staff session in production settings', async () => {
  const prod = { ...ctx, environment: 'production' };
  // A separate factor namespace simulates a fresh environment on the disposable test cluster.
  await pool.query(
    "DELETE FROM staff_mfa_devices WHERE staff_id=(SELECT id FROM staff_users WHERE role='tester')",
  );
  const jar = empty(),
    email = 'tester@example.test';
  const login = await (
    await call(jar, 'login', { email, password }, prod)
  ).json();
  const verified = await (
    await call(
      jar,
      'verify',
      { code: new TOTP({ secret: login.enrollment_secret }).generate() },
      prod,
    )
  ).json();
  jar.csrf = verified.csrf;
  expect((await call(jar, 'dashboard', undefined, prod)).status).toBe(200);
  for (const op of ['payments/test', 'fixtures/code', 'notifications/test']) {
    expect((await call(jar, op, {}, prod)).status).toBe(403);
  }
  await pool.query(
    "UPDATE staff_sessions SET last_seen=now()-interval '9 hours' WHERE staff_id=(SELECT id FROM staff_users WHERE role='tester')",
  );
  expect((await call(jar, 'dashboard', undefined, prod)).status).toBe(401);
});

it('matches the six independent permission columns for representative module actions', () => {
  const cases: Record<string, string> = {
    dashboard: 'YYYYYY',
    users: 'YY---Y',
    unmask: 'YY---Y',
    testers: 'YY----',
    fixtures: 'YYY-Y-',
    inspector: 'YYY-YY',
    kb: 'YYYYY-',
    'kb/edit': 'YYY---',
    'native/review': 'YY-Y--',
    ai: 'YYY-YY',
    copy: 'YY-Y--',
    legal: 'Y-----',
    remedies: 'YYYYY-',
    'flags/change': 'YY----',
    'flags/request': '----Y-',
    jobs: 'YY--YY',
    'jobs/retry': 'YY--Y-',
    payments: 'YY--YY',
    'payments/live': 'Y-----',
    'notifications/edit': 'YY-Y--',
    'notifications/test': 'YY--Y-',
    'notifications/broadcast': 'YY----',
    audit: 'YYYYYY',
    settings: 'YY----',
    'staff/role': 'YY----',
    'requests/intake': 'YY---Y',
    'requests/complete': 'YY----',
    approvals: 'Y-----',
  };
  for (const [op, expected] of Object.entries(cases))
    expect(
      roles.map((role) => (allowed(op as Action, role) ? 'Y' : '-')).join(''),
      op,
    ).toBe(expected);
});

it('rotates recovery credentials, consumes a code once and keeps secrets out of audit', async () => {
  const rotated = await (await call(jars.admin, 'recovery/rotate', {})).json();
  expect(rotated.recovery_codes).toHaveLength(8);
  const key = rotated.recovery_codes[0],
    jar = empty();
  expect(
    (await call(jar, 'login', { email: 'admin@example.test', password }))
      .status,
  ).toBe(200);
  expect((await call(jar, 'verify', { recovery_code: key })).status).toBe(200);
  expect(
    (await call(jar, 'login', { email: 'admin@example.test', password }))
      .status,
  ).toBe(200);
  expect((await call(jar, 'verify', { recovery_code: key })).status).toBe(401);
  const audit = JSON.stringify(
    (await pool.query('SELECT * FROM audit_log')).rows,
  );
  expect(audit).not.toContain(key);
  expect(audit).not.toContain(password);
  expect(audit).not.toContain('admin@example.test');
  expect(
    (
      await pool.query(
        'SELECT code_hash FROM staff_recovery_codes WHERE code_hash=$1',
        [key],
      )
    ).rowCount,
  ).toBe(0);
});

it('builds a public-field export only for the account on the request', async () => {
  const user = (
    await pool.query(
      "SELECT user_id FROM profiles WHERE display_name='Asha' LIMIT 1",
    )
  ).rows[0].user_id;
  const request = await (
    await call(jars.support, 'requests/intake', {
      kind: 'export',
      user_id: user,
    })
  ).json();
  expect(
    (await call(jars.support, 'requests/export', { id: request.id })).status,
  ).toBe(403);
  const data = await (
    await call(jars.owner, 'requests/export', { id: request.id })
  ).json();
  const expected = (
    await pool.query(
      'SELECT id FROM profiles WHERE user_id=$1 AND deleted_at IS NULL',
      [user],
    )
  ).rows
    .map((r) => r.id)
    .sort();
  expect(data.profiles.map((p: { id: string }) => p.id).sort()).toEqual(
    expected,
  );
  for (const p of data.profiles)
    expect(Object.keys(p).sort()).toEqual([
      'display_name',
      'id',
      'relation',
      'time_precision',
    ]);
});

it('exposes the allowlisted settings shape without injected values', async () => {
  const payload = await (await call(jars.owner, 'settings')).json();
  expect(payload.map((v: { name: string }) => v.name)).toEqual([
    'AI_PHRASER_PROVIDER',
    'AI_PHRASER_MODEL',
    'ANTHROPIC_API_KEY',
    'AI_PROVIDER',
    'GEMINI_API_KEY',
    'OPENAI_API_KEY',
    'RAZORPAY_KEY_ID',
    'RAZORPAY_KEY_SECRET',
    'RESEND_API_KEY',
    'SWEPH_PATH',
    'OTP_PROVIDER',
    'ADMIN_BOOTSTRAP_OWNER_EMAIL',
  ]);
  for (const line of payload)
    expect(line).toEqual({
      name: expect.any(String),
      present: expect.any(Boolean),
    });
});

it('returns generic first- and second-factor failures and authenticates with a recovery code', async () => {
  const email = 'owner@example.test';
  const jar = empty();
  const wrongPassword = randomBytes(24).toString('hex');
  const rejected = await call(jar, 'login', { email, password: wrongPassword });
  expect(rejected.status).toBe(401);
  expect(await rejected.json()).toEqual({ error: 'Sign-in failed' });
  expect(rejected.headers.getSetCookie()).toEqual([]);

  const first = await call(jar, 'login', { email: email.toUpperCase(), password });
  expect(await first.json()).toEqual({ next: 'totp' });
  expect(first.headers.getSetCookie()).toHaveLength(2);
  const badFactor = await call(jar, 'verify', { recovery_code: wrongPassword });
  expect(badFactor.status).toBe(401);
  expect(await badFactor.json()).toEqual({ error: 'Verification failed' });

  const { recovery_codes } = await (await call(jars.owner, 'recovery/rotate', {})).json();
  const verified = await call(jar, 'verify', { recovery_code: recovery_codes[0] });
  expect(verified.status).toBe(200);
  const verifiedBody = await verified.json();
  expect(Object.keys(verifiedBody)).toEqual(['csrf']);
  jar.csrf = verifiedBody.csrf;
  const dashboard = await call(jar, 'dashboard');
  expect(dashboard.headers.get('X-Staff-Role')).toBe('owner');
  expect(dashboard.headers.get('X-Staff-CSRF') === jar.csrf).toBe(true);
  expect((await call(jar, 'logout', {})).status).toBe(200);
  expect((await call(jar, 'dashboard')).status).toBe(401);

  const audit = JSON.stringify((await pool.query('SELECT * FROM audit_log')).rows);
  for (const value of [email, wrongPassword, recovery_codes[0]]) {
    expect(audit.includes(value)).toBe(false);
  }
});

it('previews, atomically approves, and undoes only the selected KB rules', async () => {
  const draft = 'numerology.pythagorean.soul-urge',
    reviewed = 'western.transits.natal-contact-trine',
    approved = 'western.transits.natal-contact-square',
    unrelated = 'western.transits.natal-contact-sextile',
    unknown = 'fixture.unknown-rule';
  const owner = jars.owner;
  const { rows: priorEvents } = await pool.query(
    "SELECT id FROM audit_log WHERE action IN ('kb/bulk-approve','kb/bulk-approve.undo')",
  );
  const choices = [[reviewed, 'in_review'], [approved, 'approved'], [unrelated, 'draft']];
  for (const [key, state] of choices)
    await pool.query('INSERT INTO rule_catalogue(rule_key,source_path,state) VALUES($1,$2,$3)',
      [key, knowledge().get(key)?.path, state]);
  const ids = [draft, reviewed, approved, unknown, draft].join(',\n');
  const payload = { mode: 'preview', ids };
  expect((await call(jars.admin, 'kb/bulk-approve', payload)).status).toBe(403);
  const preview = await (await call(owner, 'kb/bulk-approve', payload)).json();
  expect(preview).toEqual({
    to_approve: 2, unknown: [unknown], already_approved: [approved], preview: expect.any(String),
  });
  const states = async () => Object.fromEntries((await pool.query(
    'SELECT rule_key,state FROM rule_catalogue WHERE rule_key=ANY($1)',
    [[draft, reviewed, approved, unrelated, unknown]],
  )).rows.map(row => [row.rule_key, row.state]));
  expect(await states()).toEqual(Object.fromEntries(choices));
  const approval = { mode: 'approve', ids, preview: preview.preview };

  // Force the audit append to fail and verify that the overlay insert and state change roll back together.
  await pool.query("ALTER TABLE audit_log ADD CONSTRAINT fixture_block_bulk CHECK (action <> 'kb/bulk-approve') NOT VALID");
  try {
    expect((await call(owner, 'kb/bulk-approve', approval)).status).toBe(503);
    expect(await states()).toEqual(Object.fromEntries(choices));
  } finally {
    await pool.query('ALTER TABLE audit_log DROP CONSTRAINT fixture_block_bulk');
  }

  expect(await (await call(owner, 'kb/bulk-approve', approval)).json()).toEqual({ approved: 2 });
  expect(await states()).toEqual({ [draft]: 'approved', [reviewed]: 'approved', [approved]: 'approved', [unrelated]: 'draft' });
  expect((await call(owner, 'kb/bulk-approve', approval)).status).toBe(409);
  const undo = { mode: 'undo', ids: [unknown, approved, reviewed, draft].join('\n') };
  expect((await call(owner, 'kb/bulk-approve', { ...undo, ids: draft })).status).toBe(409);
  expect(await (await call(owner, 'kb/bulk-approve', undo)).json()).toEqual({ restored: 2 });
  expect(await states()).toEqual({ ...Object.fromEntries(choices), [draft]: 'draft' });
  expect((await call(owner, 'kb/bulk-approve', undo)).status).toBe(409);
  const audit = (await pool.query(
    "SELECT action,new_value FROM audit_log WHERE action IN ('kb/bulk-approve','kb/bulk-approve.undo') AND id <> ALL($1) ORDER BY created_at",
    [priorEvents.map(row => row.id)],
  )).rows;
  expect(audit.map(row => row.action)).toEqual(['kb/bulk-approve', 'kb/bulk-approve.undo']);
  expect(audit[0].new_value.before).toEqual(expect.arrayContaining([
    expect.objectContaining({ key: draft, state: 'draft' }),
    expect.objectContaining({ key: reviewed, state: 'in_review' }),
  ]));
});

it('accepts a 900-ID preview while preserving the ordinary byte limit', async () => {
  const ids = Array.from({ length: 900 }, (_, i) => 'fixture.catalogue-rule-' + i).join(',');
  expect(Buffer.byteLength(ids)).toBeGreaterThan(20000);
  const preview = await call(jars.owner, 'kb/bulk-approve', { mode: 'preview', ids });
  expect(preview.status).toBe(200);
  expect((await preview.json()).unknown).toHaveLength(900);
  expect((await call(jars.owner, 'logout', { extra: 'é'.repeat(10000) })).status).toBe(413);
  expect((await call(jars.owner, 'kb/bulk-approve', { mode: 'preview', ids: ids.repeat(10) })).status).toBe(413);
  expect((await call(jars.owner, 'dashboard')).status).toBe(200);
});

it('requires an owner for grants of the owner role, allows scoped lower-role grants', async () => {
  const reviewer = (
    await pool.query(
      "SELECT id FROM staff_users WHERE email='reviewer@example.test'",
    )
  ).rows[0];
  expect(
    (await call(jars.admin, 'staff/role', { id: reviewer.id, role: 'owner' }))
      .status,
  ).toBe(403);
  expect(
    (await call(jars.owner, 'staff/role', { id: reviewer.id, role: 'owner' }))
      .status,
  ).toBe(200);
  expect((await call(jars['astrologer-reviewer'], 'dashboard')).status).toBe(
    401,
  );
});
