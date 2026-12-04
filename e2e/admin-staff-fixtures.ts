import { randomBytes } from 'node:crypto';
import { mkdtemp } from 'node:fs/promises';
import { createServer, request, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { createRequire } from 'node:module';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { admin } from '../apps/api/src/staff/api';
import { hashPassword, type Context } from '../apps/api/src/staff/security';
import { staffProxy } from '../apps/admin/lib/staff-proxy';

// The API workspace owns the database and TOTP dependencies.
const apiRequire = createRequire(resolve('apps/api/package.json'));
const { Pool } = apiRequire('pg');
const { default: EmbeddedPostgres } = apiRequire('embedded-postgres');
const { TOTP } = apiRequire('otpauth');

async function listen(server: Server) {
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done));
  return (server.address() as AddressInfo).port;
}

function close(server: Server) {
  return new Promise<void>(done => server.close(() => done()));
}

function send(reply: Response, outgoing: ServerResponse) {
  const headers = Object.fromEntries(reply.headers);
  delete headers['set-cookie'];
  outgoing.writeHead(reply.status, { ...headers, 'set-cookie': reply.headers.getSetCookie() });
  if (reply.body) Readable.fromWeb(reply.body as import('node:stream/web').ReadableStream).pipe(outgoing);
  else outgoing.end();
}

async function incoming(origin: string, req: IncomingMessage) {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers))
    for (const part of Array.isArray(value) ? value : value === undefined ? [] : [value])
      headers.append(name, part);
  const chunks: Uint8Array[] = [];
  for await (const chunk of req) chunks.push(chunk);
  return new Request(origin + req.url, {
    method: req.method,
    headers,
    ...(req.method === 'POST' && { body: Buffer.concat(chunks) }),
  });
}

export async function localStaffPortal() {
  const reservation = createServer();
  const port = await listen(reservation);
  await close(reservation);
  const dir = await mkdtemp(join(tmpdir(), 'admin-portal-'));
  const key = randomBytes(16).toString('hex');
  const password = randomBytes(24).toString('hex');
  const db = new EmbeddedPostgres({
    databaseDir: dir, user: 'postgres', password: key, port, persistent: false,
    postgresFlags: ['-c', 'listen_addresses=127.0.0.1', '-k', dir],
    autoRehydrateSymlinks: true, onLog: () => {}, onError: () => {},
  });
  const connectionString = 'postgres://postgres:' + key + '@127.0.0.1:' + port + '/postgres';
  const pool: Parameters<typeof admin>[1] = new Pool({ connectionString });
  const clientClosures = new Set<Promise<void>>();
  pool.on('connect', client => {
    const closed = new Promise<void>(done => client.once('end', done));
    clientClosures.add(closed);
    void closed.then(() => clientClosures.delete(closed));
  });
  const ctx: Context = {
    environment: 'test', origin: '', publicOrigin: 'https://web.example.test',
    secret: randomBytes(32).toString('hex'),
  };
  const actions: string[] = [];
  const api = createServer(async (req, res) => {
    const input = await incoming(ctx.origin, req);
    actions.push(new URL(input.url).pathname);
    send(await admin(input, pool, ctx), res);
  });
  let target = '';
  const site = createServer(async (req, res) => {
    if (req.url?.startsWith('/staff/')) {
      send(await staffProxy(await incoming(ctx.origin, req), target), res);
      return;
    }
    const next = request({ host: '127.0.0.1', port: 3001, path: req.url, headers: req.headers }, reply => {
      res.writeHead(reply.statusCode ?? 503, reply.headers);
      reply.pipe(res);
    });
    next.on('error', () => res.writeHead(503).end());
    req.pipe(next);
  });
  await db.initialise();
  await db.start();
  async function dispose() {
    await close(site);
    await close(api);
    await pool.end();
    // Pool.end can resolve before idle clients have closed their sockets.
    await Promise.all(clientClosures);
    await db.stop();
  }
  try {
    const { run } = await import(pathToFileURL(resolve('packages/db/src/local.ts')).href) as typeof import('../packages/db/src/local');
    await run('up', connectionString);
    await run('seed', connectionString, 'test');
    await pool.query("UPDATE staff_users SET password_hash=$1 WHERE email IN ('owner@example.test','kn-reviewer@example.test')", [
      await hashPassword(password),
    ]);
    await pool.query(`
      UPDATE profiles SET local_date='1999-01-20', local_time='14:00', birth_instant='1999-01-20 08:30:00+00'
      WHERE id=md5('fixture:profile:Ashaknown')::uuid;
      INSERT INTO ai_generations(profile_id, provider, model, template_version)
      VALUES (md5('fixture:profile:Ashaknown')::uuid, 'fixture-provider', 'fixture-model', 'fixture-template');
      INSERT INTO data_requests(user_id, kind, status, due_at)
      VALUES (md5('fixture:user:Asha')::uuid, 'export', 'pending', now());
    `);
    target = 'http://127.0.0.1:' + await listen(api);
    ctx.origin = 'http://127.0.0.1:' + await listen(site);
    return {
      origin: ctx.origin, actions, dispose, password,
      code: (secret: string): string => new TOTP({ secret }).generate(),
      expireSessions: () => pool.query('UPDATE staff_sessions SET revoked_at=now()'),
    };
  } catch (error) {
    await dispose();
    throw error;
  }
}
