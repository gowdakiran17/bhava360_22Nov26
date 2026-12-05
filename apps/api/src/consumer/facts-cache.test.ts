import { expect, it, vi } from 'vitest';
import { factsCache } from './facts-cache';

it('shares concurrent and warm work and evicts the least recently used facts', async () => {
  const get = factsCache<number>(2);
  const compute = vi.fn(() => 1);
  const asha = ['asha', '2026-12-05'];
  const ravi = ['ravi', '2026-12-05'];
  const tomorrow = ['asha', '2026-12-06'];

  const first = get(asha, compute);
  expect(get(asha, compute)).toBe(first);
  expect(await first).toBe(1);
  await get(ravi, () => 2);
  expect(await get(asha, compute)).toBe(1);
  await get(tomorrow, () => 3);
  expect(await get(asha, compute)).toBe(1);
  expect(compute).toHaveBeenCalledTimes(1);
  expect(await get(ravi, () => 4)).toBe(4);
});

it('allows successful retries after computation fails', async () => {
  const get = factsCache<number>(2);
  const key = ['asha', '2026-12-05'];
  await expect(get(key, () => Promise.reject(new Error('unavailable'))))
    .rejects.toThrow('unavailable');
  expect(await get(key, () => 2)).toBe(2);
});
