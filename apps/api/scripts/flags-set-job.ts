import { parseArgs } from 'node:util';
import { configuredDatabasePool, transaction } from '../src/database';
import { resolveFlagEnvironment } from '../src/flag-environment';
import { auditedFlagChange, readFlag } from '../src/staff/flag-change';
import { demand, token, type Context, type Staff } from '../src/staff/security';

const allowedKeys = new Set(['module.numerology', 'module.western']);

async function main() {
  const { values } = parseArgs({
    options: { set: { type: 'string' }, 'dry-run': { type: 'boolean' }, apply: { type: 'boolean' } },
  });
  demand(values.set && !(values.apply && values['dry-run']));
  const environment = process.env.APP_ENV?.trim();
  demand(environment, 503, 'APP_ENV is required');
  const keys = values.set.split(',').map(assignment => {
    const [key, value, ...extra] = assignment.split('=');
    demand(allowedKeys.has(key) && value === 'on' && !extra.length);
    return key;
  }).sort();
  demand(new Set(keys).size === keys.length);

  const pool = configuredDatabasePool();
  demand(pool, 503, 'Database configuration is required');
  try {
    const result = await transaction(pool, async db => {
      if (!values.apply) {
        const flagEnvironment = resolveFlagEnvironment(environment);
        const preview = [];
        for (const key of keys) {
          const current = await readFlag(db, flagEnvironment, key);
          demand(typeof current === 'boolean');
          preview.push({ environment: flagEnvironment, key, current, target: true });
        }
        return preview;
      }

      const { rows: owners } = await db.query<Pick<Staff, 'id' | 'role'>>(
        "SELECT id, role FROM staff_users WHERE role='owner' AND disabled_at IS NULL AND (expires_at IS NULL OR expires_at>now()) LIMIT 2 FOR SHARE",
      );
      demand(owners.length === 1, 503, 'Exactly one active owner is required');
      const context: Context = { environment, origin: 'flags-set-job', publicOrigin: '', secret: token() };
      const request = new Request('http://localhost', { headers: { 'user-agent': 'flags-set-job' } });
      const changes = [];
      // Lock flags in key order so concurrent jobs serialize and recheck the current value.
      for (const key of keys) {
        const { preview } = await auditedFlagChange(
          db, context, request, owners[0], { environment, key, value: true }, 'operator-job',
        );
        changes.push(preview);
      }
      return changes;
    });
    console.log(JSON.stringify(result));
  } finally {
    await pool.end();
  }
}

if (typeof require !== 'undefined' && require.main === module) {
  void main().catch(() => {
    console.error('Flag job refused. Check --set assignments, environment configuration, database schema, and active owner.');
    process.exitCode = 1;
  });
}
