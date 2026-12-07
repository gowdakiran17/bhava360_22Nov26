import type { PoolClient } from 'pg';
import { resolveFlagEnvironment } from '../flag-environment';
import { audit, demand, string, type Context, type Input, type Staff } from './security';

type FlagValue = boolean | string;
type FlagChange = { environment: string; key: string; value: FlagValue };
type Authorization = {
  target: string;
  authorize: (change: FlagChange) => Promise<{ note: string; approvalId?: string }>;
};

const stringValues: Record<string, string[]> = {
  'matching.default': ['Ashtakoota', 'Porutham'],
  'vedic.houses': ['whole-sign'],
  'western.houses': ['Placidus'],
};

export async function readFlag(db: PoolClient, environment: string, key: string, lock = false) {
  const { rows: [flag] } = await db.query<{ value: unknown }>(
    'SELECT value FROM feature_flags WHERE environment=$1 AND key=$2' + (lock ? ' FOR UPDATE' : ''),
    [environment, key],
  );
  demand(flag, 404, 'Unknown record');
  return flag.value;
}

export async function auditedFlagChange(
  db: PoolClient,
  context: Context,
  request: Request,
  actor: Pick<Staff, 'id' | 'role'>,
  input: Input,
  source: Authorization | 'operator-job',
) {
  const requestedEnvironment = string(input.environment);
  const environment = source === 'operator-job'
    ? resolveFlagEnvironment(requestedEnvironment)
    : requestedEnvironment;
  const key = string(input.key);
  const before = await readFlag(db, environment, key, true);
  const value = input.value;
  demand(typeof before === typeof value && (typeof value === 'boolean' || typeof value === 'string'));
  if (typeof value === 'string') demand(stringValues[key]?.includes(value));

  const result = { environment, key, value };
  const preview = { key, current: before, target: value };
  if (source === 'operator-job' && before === value) return { result, preview };

  const authorization = source === 'operator-job' ? undefined : await source.authorize(result);
  await db.query(
    'UPDATE feature_flags SET value=$3::jsonb WHERE environment=$1 AND key=$2',
    [environment, key, JSON.stringify(value)],
  );
  await audit(
    db, context, request, actor, 'flags/change',
    source === 'operator-job' ? actor.id : source.target,
    authorization?.note,
    { ...result, approval_id: authorization?.approvalId },
    { environment, key, value: before },
  );
  return { result, preview };
}
