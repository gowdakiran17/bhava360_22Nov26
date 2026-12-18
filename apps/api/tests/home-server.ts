// Playwright fixture. Seed a private loopback DB, then run the production API build.
import { randomBytes } from 'node:crypto';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer, type AddressInfo } from 'node:net';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import EmbeddedPostgres from 'embedded-postgres';
import { Pool } from 'pg';
import { run } from '../../../packages/db/src/local';
import { issueFixtureCode, FixtureMailbox } from '../src/consumer/otp';

async function serve() {
  if (process.env.APP_ENV !== 'test')
    throw new Error('Test fixture requires APP_ENV=test');
  const socket = createServer();
  socket.listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const port = (socket.address() as AddressInfo).port;
  await new Promise<void>((resolve) => socket.close(() => resolve()));
  const directory = await mkdtemp(join(tmpdir(), 'bhava-live-home-'));
  const password = randomBytes(24).toString('hex'),
    secret = randomBytes(32).toString('hex');
  const db = new EmbeddedPostgres({
    databaseDir: directory,
    user: 'postgres',
    password,
    port,
    persistent: false,
    postgresFlags: ['-c', 'listen_addresses=127.0.0.1', '-k', directory],
    autoRehydrateSymlinks: true,
    onLog: () => {},
  });
  await db.initialise();
  await db.start();
  const url = `postgres://postgres:${password}@127.0.0.1:${port}/postgres`;
  const webOrigin = 'http://127.0.0.1:3215';
  try {
    await run('up', url);
    await run('seed', url, 'test');
    if (process.argv.includes('--enable-numerology')) {
      const pool = new Pool({ connectionString: url });
      try {
        await pool.query("UPDATE feature_flags SET value='true' WHERE key='module.numerology' AND environment='development'");
      } finally {
        await pool.end();
      }
    }
    if (process.argv.includes('--audit-asha')) {
      const pool = new Pool({ connectionString: url });
      try {
        await pool.query(
          `UPDATE profiles SET local_date=$1, local_time=$2, birth_instant=$3
           WHERE user_id=md5('fixture:user:Asha')::uuid AND relation='self'`,
          ['1999-01-20', '14:00', '1999-01-20T08:30:00Z'],
        );
      } finally {
        await pool.end();
      }
    }
    let code: string | undefined;
    if (!process.argv.includes('--request-in-app')) {
      const pool = new Pool({ connectionString: url }),
        client = await pool.connect();
      code = await issueFixtureCode(
        client,
        {
          environment: 'test',
          secret,
          webOrigin,
          delivery: new FixtureMailbox(),
        },
        { channel: 'email', identifier: 'asha@example.test' },
        '127.0.0.1',
      );
      client.release();
      await pool.end();
    }
    const api = spawn(
      process.execPath,
      [
        'node_modules/next/dist/bin/next',
        'start',
        '-H',
        '127.0.0.1',
        '-p',
        '3216',
      ],
      {
        cwd: 'apps/api',
        env: {
          ...process.env,
          DATABASE_URL: url,
          SESSION_SECRET: secret,
          API_ORIGIN: 'http://127.0.0.1:3216',
          WEB_ORIGIN: webOrigin,
        },
        stdio: ['ignore', 'ignore', 'inherit'],
      },
    );
    try {
      let ready = false;
      for (let i = 0; i < 100; i++) {
        if (api.exitCode !== null) throw new Error('API exited during startup');
        if (
          await fetch('http://127.0.0.1:3216/health').then(
            (r) => r.ok,
            () => false,
          )
        ) {
          ready = true;
          break;
        }
        await new Promise((r) => setTimeout(r, 100));
      }
      if (!ready) throw new Error('Fixture API did not become ready');
      // The optional pre-issued code travels over a private pipe to the test parent only.
      process.stdout.write(JSON.stringify({ ready, code }) + '\n');
      if (process.argv.includes('--session-review-control')) {
        const pool = new Pool({ connectionString: url });
        const control = createInterface({ input: process.stdin });
        const operations: Record<string, string> = {
          'near-expiry': "UPDATE sessions SET expires_at=now()+interval '1 minute'",
          expired: "UPDATE sessions SET expires_at=now()-interval '1 second'",
          'after-cooldown': "UPDATE otp_challenges SET created_at=now()-interval '6 seconds'",
        };
        try {
          for await (const command of control) {
            if (!Object.hasOwn(operations, command)) throw new Error('Unknown fixture command');
            await pool.query(operations[command]);
            process.stdout.write('updated\n');
          }
        } finally {
          await pool.end();
        }
      } else {
        process.stdin.resume();
        await once(process.stdin, 'end');
      }
    } finally {
      api.kill();
      if (api.exitCode === null) await once(api, 'exit');
    }
  } finally {
    await db.stop();
  }
}
serve().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
