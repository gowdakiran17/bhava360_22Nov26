import type { Pool } from 'pg';
import { transaction } from '../consumer/common';
import { login, verify, authenticate, response, recoveryCodes } from './auth';
import { auditedBulkApproval } from './bulk-approval';
import { consumeApproval } from './content';
import { auditedFlagChange } from './flag-change';
import { operate, staffDirectory } from './operations';
import { allowed, policy, reads, type Action } from './policy';
import {
  Failure,
  audit,
  id,
  cookie,
  demand,
  headerCookie,
  mac,
  pending,
  reason,
  session,
  throttle,
  type Context,
  type Input,
} from './security';

export async function admin(req: Request, pool: Pool, c: Context) {
  try {
    const url = new URL(req.url),
      origin = req.headers.get('origin'),
      expected = new URL(c.origin),
      host = req.headers.get('host') ?? url.host,
      apiOrigin = process.env.API_ORIGIN || process.env.RENDER_EXTERNAL_URL;
    demand(
      expected.origin !== new URL(c.publicOrigin).origin &&
        (host === expected.host || (apiOrigin && host === new URL(apiOrigin).host)) &&
        url.pathname.startsWith('/staff/'),
      403,
      'Staff origin required',
    );
    demand(
      (!origin || origin === expected.origin) &&
        (req.method === 'GET' || origin === expected.origin),
      403,
      'Origin refused',
    );
    const action = url.pathname.slice(7);
    let b: Input = Object.fromEntries(url.searchParams);
    if (req.method === 'POST') {
      demand(
        req.headers.get('content-type')?.split(';')[0] === 'application/json',
        415,
      );
      const limit = action === 'kb/bulk-approve' ? 200000 : 20000;
      demand(Number(req.headers.get('content-length')) <= limit, 413);
      const reader = req.body?.getReader();
      const decoder = new TextDecoder();
      let raw = '';
      let bytes = 0;
      if (reader) {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          bytes += value.byteLength;
          if (bytes > limit) {
            void reader.cancel().catch(() => {});
            throw new Failure(413, 'Invalid request');
          }
          raw += decoder.decode(value, { stream: true });
        }
        raw += decoder.decode();
      }
      try {
        b = JSON.parse(raw);
      } catch {
        throw new Failure(400, 'Invalid JSON');
      }
      demand(b && typeof b === 'object' && !Array.isArray(b));
      if (action === 'login') return await login(pool, c, req, b);
      if (action === 'verify') return await verify(pool, c, req, b);
    }
    demand(Object.hasOwn(policy, action), 404, 'Unknown staff route');
    const op = action as Action;
    const directory = op === 'staff/role' && req.method === 'GET';
    demand(
      directory || req.method === (reads.has(op) ? 'GET' : 'POST'),
      405,
      'Method not allowed',
    );
    demand(cookie(req, session), 401, 'Login required');
    return await transaction(pool, async (db) => {
      const s = await authenticate(db, c, req);
      if (!allowed(op, s.role)) {
        await audit(db, c, req, s, op + '.denied');
        return response({ error: 'Permission denied' }, 403);
      }
      if (op === 'unmask' || op === 'requests/export')
        await throttle(db, c, op, s.id, 10);
      await db.query('SAVEPOINT staff_action');
      try {
        const target =
          typeof b.id === 'string' &&
          /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(b.id)
            ? b.id
            : s.id;
        let value: unknown;
        if (op === 'logout') {
          await db.query(
            'UPDATE staff_sessions SET revoked_at=now() WHERE token_hash=$1',
            [mac(c, 'session', cookie(req, session))],
          );
          value = { signed_out: true };
        } else if (op === 'recovery/rotate')
          value = { recovery_codes: await recoveryCodes(db, c, s) };
        else if (op === 'kb/bulk-approve')
          value = (await auditedBulkApproval(db, c, req, s, b)).result;
        else if (op === 'flags/change')
          value = (await auditedFlagChange(db, c, req, s, b, {
            target,
            authorize: async (parameters) => {
              if (parameters.environment === 'production')
                await consumeApproval(db, op, parameters, b.approval);
              return {
                note: b.reason ? reason(b.reason) : 'Staff operation',
                approvalId: b.approval ? id(b.approval) : undefined,
              };
            },
          })).result;
        else if (directory) value = await staffDirectory(db);
        else value = await operate(db, s, c, op, b);
        // Audit only fields explicitly approved for this operation. Never serialize requests or responses.
        const details: Input = {};
        if (op === 'legal') details.file_sha256 = b.file_sha256;
        if (op === 'flags/request')
          Object.assign(details, {
            key: b.key,
            environment: b.environment,
            value: b.value,
          });
        if (op === 'kb/transition')
          Object.assign(details, { entry: b.entry, state: b.state });
        if (op === 'staff/role') details.role = b.role;
        if (op === 'approvals')
          details.approval_id = (value as { id: string }).id;
        if (
          b.approval &&
          [
            'kb/transition',
            'requests/complete',
            'payments/live',
            'notifications/broadcast',
          ].includes(op)
        )
          details.approval_id = id(b.approval);
        if (op !== 'kb/bulk-approve' && op !== 'flags/change') {
          await audit(
            db,
            c,
            req,
            s,
            op,
            target,
            b.reason ? reason(b.reason) : 'Staff operation',
            details,
          );
        }
        const reply = response(
          value,
          200,
          op === 'logout'
            ? [headerCookie(session, '', 0), headerCookie(pending, '', 0)]
            : [],
        );
        if (op === 'dashboard') {
          reply.headers.set('X-Staff-Role', s.role);
          reply.headers.set('X-Staff-CSRF', mac(c, 'csrf', cookie(req, session)));
        }
        if (op === 'flags') {
          const environment = b.environment ?? c.environment;
          reply.headers.set('X-Staff-Flags-Environment', environment === 'test' ? 'development' : String(environment));
          if (allowed('flags/change', s.role))
            reply.headers.set('X-Staff-CSRF', mac(c, 'csrf', cookie(req, session)));
        }
        return reply;
      } catch (error) {
        if (!(error instanceof Failure)) throw error;
        await db.query('ROLLBACK TO SAVEPOINT staff_action');
        await audit(db, c, req, s, op + '.denied');
        return response({ error: error.message }, error.status);
      }
    });
  } catch (e) {
    return e instanceof Failure
      ? response({ error: e.message }, e.status)
      : response({ error: 'Staff service unavailable' }, 503);
  }
}
