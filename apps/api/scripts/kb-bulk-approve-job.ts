import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import type { Pool } from 'pg';
import { configuredDatabasePool, transaction } from '../src/database';
import { auditedBulkApproval } from '../src/staff/bulk-approval';
import { demand, Failure, type Context, type Staff } from '../src/staff/security';

async function runApprovalJob(pool: Pool, ids: string, apply: boolean, environment: string) {
  demand(environment.trim(), 503, 'APP_ENV is required');
  // This job has no request IP or human user agent to audit.
  const context: Context = {
    environment,
    origin: 'kb-approve-job',
    publicOrigin: '',
    secret: randomBytes(32).toString('hex'),
  };
  const request = new Request('http://localhost', { headers: { 'user-agent': 'kb-approve-job' } });

  return transaction(pool, async db => {
    const { rows: [catalogue] } = await db.query<{ present: boolean }>(
      "SELECT to_regclass('rule_catalogue') IS NOT NULL AS present",
    );
    demand(catalogue.present, 503, 'Rule catalogue is required');
    const { rows: owners } = await db.query<Pick<Staff, 'id' | 'role'>>(
      "SELECT id, role FROM staff_users WHERE role='owner' AND disabled_at IS NULL LIMIT 2",
    );
    demand(owners.length === 1, 503, 'Exactly one active owner is required');
    const actor = owners[0];
    const preview = await auditedBulkApproval(db, context, request, actor, { ids, mode: 'preview' }, true);
    if (!apply) return preview.counts;

    demand('preview' in preview.result, 503, 'Preview failed');
    const { result, auditId } = await auditedBulkApproval(
      db, context, request, actor, { ids, mode: 'approve', preview: preview.result.preview }, true,
    );
    demand(auditId && 'approved' in result, 503, 'Approval failed');
    return { approved: result.approved, auditId };
  });
}

async function main() {
  const { values } = parseArgs({
    options: { list: { type: 'string' }, 'dry-run': { type: 'boolean' }, apply: { type: 'boolean' } },
  });
  demand(values.list && !(values.apply && values['dry-run']));
  const environment = process.env.APP_ENV?.trim();
  demand(environment, 503, 'APP_ENV is required');
  const lines = (await readFile(values.list, 'utf8')).replace(/\r?\n$/, '').split(/\r?\n/);
  demand(lines.every(line => line.length > 0 && !/[\s,]/.test(line)) &&
    new Set(lines).size === lines.length);
  const pool = configuredDatabasePool();
  demand(pool, 503, 'Database configuration is required');
  try {
    const result = await runApprovalJob(pool, lines.join('\n'), values.apply ?? false, environment);
    console.log(JSON.stringify(result));
  } finally {
    await pool.end();
  }
}

if (typeof require !== 'undefined' && require.main === module) {
  void main().catch(error => {
    if (error instanceof Failure && error.status === 409) {
      console.error('Approval refused (409).');
      process.exitCode = 3;
    } else {
      console.error('Approval job failed. Check the arguments, APP_ENV, database schema, and active owner.');
      process.exitCode = 1;
    }
  });
}
