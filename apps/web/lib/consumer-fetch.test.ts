import { afterEach, expect, it, vi } from 'vitest';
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


afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it.each(['week', 'month'])('retries a 503 for Home %s with a fresh timeout', async period => {
  vi.useFakeTimers();
  const first = new AbortController();
  const second = new AbortController();
  const timeout = vi.spyOn(AbortSignal, 'timeout')
    .mockReturnValueOnce(first.signal).mockReturnValueOnce(second.signal);
  const fetch = vi.spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ period }));

  const reading = consumerFetch('home?period=' + period);
  await vi.advanceTimersByTimeAsync(1_999);
  expect(fetch).toHaveBeenCalledTimes(1);
  first.abort();
  await vi.advanceTimersByTimeAsync(1);
  expect(await (await reading).json()).toEqual({ period });
  expect(timeout.mock.calls).toEqual([[15_000], [15_000]]);
  expect(fetch.mock.calls.map(([, init]) => init?.signal)).toEqual([first.signal, second.signal]);
  expect(second.signal.aborted).toBe(false);
});

it.each([401, 404, 409])('does not retry status %i', async status => {
  const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status }));
  expect((await consumerFetch('home?period=week')).status).toBe(status);
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('retries a timeout, a network failure and a gateway error on the backoff schedule', async () => {
  vi.useFakeTimers();
  const fetch = vi.spyOn(globalThis, 'fetch')
    .mockRejectedValueOnce(new DOMException('Deadline elapsed', 'TimeoutError'))
    .mockRejectedValueOnce(new TypeError('Failed to fetch'))
    .mockResolvedValueOnce(new Response(null, { status: 504 }))
    .mockResolvedValueOnce(Response.json({}));
  const reading = consumerFetch('chart');
  for (const [index, delay] of [2_000, 4_000, 8_000].entries()) {
    await vi.advanceTimersByTimeAsync(delay - 1);
    expect(fetch).toHaveBeenCalledTimes(index + 1);
    await vi.advanceTimersByTimeAsync(1);
  }
  expect((await reading).ok).toBe(true);
  expect(fetch).toHaveBeenCalledTimes(4);
});

it('does not retry a failed session check or a write', async () => {
  vi.useFakeTimers();
  const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
    new Response(null, { status: 502 }));
  expect((await consumerFetch('session')).status).toBe(502);
  await vi.runAllTimersAsync();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect((await consumerFetch('session', { method: 'PATCH' })).status).toBe(502);
  expect(fetch).toHaveBeenCalledTimes(2);
});

it.each([['chart', 'kn'], ['dasha', 'hi']] as const)(
  'sends the UI locale on the first %s read and each retry before device bootstrap',
  async (route, locale) => {
    vi.useFakeTimers();
    const fetch = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json({}));
    const reading = consumerFetch(route + '?date=2026-12-06', {}, locale);
    await vi.advanceTimersByTimeAsync(2_000);
    expect((await reading).ok).toBe(true);
    expect(fetch.mock.calls.map(([path]) => path)).toEqual([
      '/consumer/' + route + '?date=2026-12-06&lang=' + locale,
      '/consumer/' + route + '?date=2026-12-06&lang=' + locale,
    ]);
  },
);

it('shares an unauthenticated session request when one subscriber aborts', async () => {
  let reply!: (response: Response) => void;
  const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(
    () => new Promise(resolve => { reply = resolve; }),
  );
  const caller = new AbortController();
  const first = consumerFetch('session', { signal: caller.signal });
  const second = consumerFetch('session');
  const cancelled = expect(first).rejects.toMatchObject({ name: 'AbortError' });
  caller.abort();
  expect(fetch.mock.calls[0][1]?.signal?.aborted).toBe(false);
  reply(Response.json({ error: 'signIn' }, { status: 401 }));
  await cancelled;
  expect((await second).status).toBe(401);
  expect((await consumerFetch('session')).status).toBe(401);
  expect(fetch).toHaveBeenCalledTimes(1);
});
