import { expect, it, vi } from 'vitest';
import { consumerFetch } from './consumer-fetch';

it('bounds a consumer request and also allows its caller to cancel it', async () => {
  const deadline = new AbortController();
  const caller = new AbortController();
  const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(deadline.signal);
  const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response());
  try {
    await consumerFetch('planner', { signal: caller.signal });
    await consumerFetch('festivals', { signal: caller.signal });
    expect(timeout).toHaveBeenCalledWith(15_000);
    expect(fetch.mock.calls[0][0]).toBe('/consumer/planner');
    expect(fetch.mock.calls[0][1]?.cache).toBe('no-store');
    const planner = fetch.mock.calls[0][1]?.signal;
    const festivals = fetch.mock.calls[1][1]?.signal;
    caller.abort();
    expect(planner?.aborted).toBe(true);
    expect(festivals?.aborted).toBe(true);

    await consumerFetch('home?period=week');
    deadline.abort();
    expect(fetch.mock.calls[2][1]?.signal?.aborted).toBe(true);
  } finally {
    timeout.mockRestore();
    fetch.mockRestore();
  }
});
