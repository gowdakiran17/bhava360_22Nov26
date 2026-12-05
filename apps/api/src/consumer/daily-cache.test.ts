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

it('expires at the supplied deadline and skips caching work that finishes after it', async () => {
  const now = vi.spyOn(Date, 'now').mockReturnValue(100);
  try {
    const cached = dailyCache(1024);
    const build = vi.fn(async () => Response.json('ready'));
    await cached('planner', build, 110);
    now.mockReturnValue(109);
    await cached('planner', build, 110);
    expect(build).toHaveBeenCalledTimes(1);

    now.mockReturnValue(110);
    await cached('planner', build, 110);
    await cached('planner', build, 120);
    expect(build).toHaveBeenCalledTimes(3);
  } finally {
    now.mockRestore();
  }
});
