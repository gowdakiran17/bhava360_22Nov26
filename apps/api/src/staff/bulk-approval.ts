import { createHash } from 'node:crypto';
import type { PoolClient } from 'pg';
import { knowledge, knowledgeForApprovalJob } from './kb';
import { audit, demand, type Context, type Input, type Staff } from './security';

const hash = (value: unknown) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');

type Row = { rule_key: string; state: string; version: string };
type Previous = { key: string; state: string; version: string };

type BulkResult = {
  result: { to_approve: number; unknown: string[]; already_approved: string[]; preview: string }
    | { approved: number } | { restored: number };
  action?: 'kb/bulk-approve' | 'kb/bulk-approve.undo';
  audit?: Input;
  counts?: {
    idsInList: number;
    idsKnownToKb: number;
    idsUnknownToKb: number;
    idsWithoutRow: number;
    idsDraftRow: number;
    idsOtherStateRow: number;
    idsAlreadyApproved: number;
    idsWouldChange: number;
    firstUnknownIds: string[];
  };
};

async function bulkApproval(db: PoolClient, input: Input, operatorJob: boolean): Promise<BulkResult> {
  const { ids, mode } = input;
  demand(typeof ids === 'string' && (mode === 'preview' || mode === 'approve' || mode === 'undo'));
  const inputKeys = [...new Set(ids.split(/[\s,]+/).filter(Boolean))];
  const keys = [...inputKeys].sort();
  demand(keys.length && keys.length <= 5000 &&
    keys.every(key => /^[A-Za-z0-9][A-Za-z0-9_.-]{0,199}$/.test(key) && /[A-Za-z]/.test(key)));
  const rules = operatorJob ? knowledgeForApprovalJob() : knowledge();
  const known = keys.filter(key => rules.has(key));
  const listDigest = hash(keys);

  // Serialize bulk writes and lock catalogue rows in key order before checking a preview or restoring.
  if (mode !== 'preview') await db.query("SELECT pg_advisory_xact_lock(hashtext('staff-kb-bulk-approval'))");
  const { rows } = await db.query<Row>(
    'SELECT rule_key,state,xmin::text AS version FROM rule_catalogue WHERE rule_key=ANY($1) ORDER BY rule_key' +
      (mode === 'preview' ? '' : ' FOR UPDATE'),
    // Undo must include job-approved overlays that the staff loader skips.
    [operatorJob || mode === 'undo' ? keys : known],
  );
  const indexed = new Map(rows.map(row => [row.rule_key, row]));

  if (mode === 'undo') {
    const { rows: [event] } = await db.query<{ id: string; new_value: { before: Previous[] } }>(
      `SELECT id,new_value FROM audit_log WHERE action='kb/bulk-approve'
       AND new_value->>'list_digest'=$1 ORDER BY created_at DESC,id DESC LIMIT 1`,
      [listDigest],
    );
    demand(event, 409, 'No matching approval');
    const undone = await db.query(
      "SELECT 1 FROM audit_log WHERE action='kb/bulk-approve.undo' AND new_value->>'approval_id'=$1 LIMIT 1",
      [event.id],
    );
    demand(!undone.rowCount, 409, 'Approval already undone');
    const before = event.new_value.before;
    demand(before.every(({ key, version }) => indexed.get(key)?.state === 'approved' &&
      indexed.get(key)?.version === version), 409, 'Rules changed since approval');
    await db.query(
      `UPDATE rule_catalogue AS r SET state=previous.state::approval_state
       FROM unnest($1::text[], $2::text[]) AS previous(key,state) WHERE r.rule_key=previous.key`,
      [before.map(row => row.key), before.map(row => row.state)],
    );
    return {
      result: { restored: before.length },
      action: 'kb/bulk-approve.undo',
      audit: { list_digest: listDigest, approval_id: event.id, restored: before.map(row => row.key) },
    };
  }

  const eligible = known.filter(key => {
    const row = indexed.get(key);
    return !row || (operatorJob ? row.state === 'draft' : row.state !== 'approved');
  });
  const preview = hash([listDigest, rows]);
  if (mode === 'preview') {
    const unknown = keys.filter(key => !rules.has(key));
    const idsDraftRow = rows.filter(row => row.state === 'draft').length;
    return {
      result: {
        to_approve: eligible.length,
        unknown,
        already_approved: known.filter(key => indexed.get(key)?.state === 'approved'),
        preview,
      },
      counts: operatorJob ? {
        idsInList: keys.length,
        idsKnownToKb: known.length,
        idsUnknownToKb: unknown.length,
        idsWithoutRow: keys.length - rows.length,
        idsDraftRow,
        idsOtherStateRow: rows.length - idsDraftRow,
        idsAlreadyApproved: rows.filter(row => row.state === 'approved').length,
        idsWouldChange: eligible.length,
        firstUnknownIds: inputKeys.filter(key => !rules.has(key)).slice(0, 10),
      } : undefined,
    };
  }

  demand(input.preview === preview, 409, 'Preview is stale');
  if (operatorJob)
    demand(eligible.length === keys.length, 409, 'Every listed rule must be known and draft or without an overlay');
  demand(eligible.length, 409, 'No rules to approve');
  const missing = eligible.filter(key => !indexed.has(key));
  if (missing.length) {
    // A concurrent single-rule edit may insert an overlay after our read.
    const inserted = await db.query(
      `INSERT INTO rule_catalogue(rule_key,source_path,state)
       SELECT key,path,'draft' FROM unnest($1::text[], $2::text[]) AS entries(key,path)
       ON CONFLICT(rule_key) DO NOTHING`,
      [missing, missing.map(key => rules.get(key)?.path)],
    );
    demand(inserted.rowCount === missing.length, 409, 'Preview is stale');
  }
  const changed = await db.query<Pick<Row, 'rule_key' | 'version'>>(
    "UPDATE rule_catalogue SET state='approved' WHERE rule_key=ANY($1) RETURNING rule_key,xmin::text AS version",
    [eligible],
  );
  return {
    result: { approved: changed.rows.length },
    action: 'kb/bulk-approve',
    audit: {
      list_digest: listDigest,
      before: changed.rows.map(({ rule_key: key, version }) => ({
        key, version, state: indexed.get(key)?.state ?? 'draft',
      })),
    },
  };
}

export async function auditedBulkApproval(
  db: PoolClient,
  context: Context,
  request: Request,
  actor: Pick<Staff, 'id' | 'role'>,
  input: Input,
  operatorJob = false,
) {
  const { result, counts, action, audit: details } = await bulkApproval(db, input, operatorJob);
  const auditId = action && await audit(db, context, request, actor, action, actor.id, 'Staff operation', details);
  return { result, counts, auditId };
}
