import { expect, it } from 'vitest';
import { GET as adminHealth } from '../apps/admin/app/health/route';
import { GET as webHealth } from '../apps/web/app/health/route';

it.each([
  ['web', webHealth],
  ['admin', adminHealth],
] as const)('%s health returns HTTP 200 JSON', async (_app, health) => {
  const response = health();
  expect(response.status).toBe(200);
  expect(response.headers.get('content-type')).toBe('application/json');
  await expect(response.json()).resolves.toEqual({ status: 'ok' });
});
