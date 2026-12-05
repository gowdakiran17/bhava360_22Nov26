import { expect, it, vi } from 'vitest';
import { dailyCache } from './daily-cache';

it('shares a computation and evicts the least recently used serialized projection', async () => {
  const cached = dailyCache(1024, 2);
  const build = vi.fn(async () => Response.json({ profile: 'asha' }));
  await Promise.all([cached('asha:1:en', build), cached('asha:1:en', build)]);
  await cached('ravi:1:en', build);
  await cached('asha:1:en', build);
  await cached('asha:2:en', build);
  expect(build).toHaveBeenCalledTimes(3);
  await cached('ravi:1:en', build);
  expect(build).toHaveBeenCalledTimes(4);
});

it('does not retain oversize or failed responses', async () => {
  const cached = dailyCache(16);
  const large = vi.fn(async () => Response.json('x'.repeat(32)));
  await cached('large', large);
  await cached('large', large);
  expect(large).toHaveBeenCalledTimes(2);
  await expect(cached('failed', async () => new Response(null, { status: 503 }))).rejects.toThrow();
  expect(await cached('failed', async () => Response.json('ready'))).toBe('"ready"');
});
