import { expect, it, vi } from 'vitest';
import { createPhrasingPort } from './index';
const config = { AI_PHRASER_PROVIDER: 'claude', ANTHROPIC_API_KEY: 'test-key' };
const payload = JSON.stringify({
  sentences: ['A conversation may help.'],
  tone: 'Steady',
});
const message = {
  type: 'message',
  stop_reason: 'end_turn',
  content: [{ type: 'text', text: 'A conversation may help.' }],
};
it('disables the adapter without explicit configuration and before reading credentials in test', () => {
  for (const env of [
    {},
    { AI_PHRASER_PROVIDER: 'claude' },
    { ...config, ANTHROPIC_API_KEY: ' ' },
    { ...config, AI_PHRASER_PROVIDER: 'gemini' },
  ])
    expect(createPhrasingPort(env)).toBeUndefined();
  expect(
    createPhrasingPort({
      APP_ENV: 'test',
      AI_PHRASER_PROVIDER: 'claude',
      get ANTHROPIC_API_KEY(): never {
        throw Error('should not read');
      },
    }),
  ).toBeUndefined();
});
it('allows configured Claude phrasing in test when explicitly enabled', async () => {
  const send = vi.fn<typeof fetch>(async () => Response.json(message));
  const port = createPhrasingPort(
    { ...config, APP_ENV: 'test', AI_PHRASER_ALLOW_IN_TEST: 'true' },
    { fetch: send },
  );
  await expect(port?.phrase(payload, 'en')).resolves.toEqual({
    text: 'A conversation may help.',
    attribution: '✦ AI',
  });
  expect(send).toHaveBeenCalledOnce();
});
it.each([undefined, 'test-model'])(
  'sends a bounded Messages request with model %s',
  async (model) => {
    const send = vi.fn<typeof fetch>(async () => Response.json(message));
    const port = createPhrasingPort(
      { ...config, AI_PHRASER_MODEL: model },
      { fetch: send },
    )!;
    await expect(port.phrase(payload, 'en')).resolves.toEqual({
      text: 'A conversation may help.',
      attribution: '✦ AI',
    });
    const [url, init] = send.mock.calls[0];
    expect(url).toBe('https://api.anthropic.com/v1/messages');
    expect(init?.headers).toMatchObject({
      'anthropic-version': '2023-06-01',
      'x-api-key': config.ANTHROPIC_API_KEY,
    });
    const body = JSON.parse(String(init?.body));
    expect(body.model).toBe(model ?? 'claude-haiku-4-5');
    expect(body.max_tokens).toBeLessThanOrEqual(512);
    expect(init?.body).not.toContain(config.ANTHROPIC_API_KEY);
    expect(JSON.parse(body.messages[0].content)).toEqual({
      ...JSON.parse(payload),
      locale: 'en',
    });
  },
);
it.each([
  () => new Response('', { status: 403 }),
  () => new Response('', { status: 503 }),
  () => new Response('{'),
  () => Response.json({}),
  () => Response.json({ ...message, content: [] }),
  () => Response.json({ ...message, content: [{ type: 'text', text: ' ' }] }),
  () => Response.json({ ...message, stop_reason: 'max_tokens' }),
  () => {
    throw Error('private detail');
  },
])(
  'rejects an unsuccessful or incomplete reply with a generic error',
  async (reply) => {
    await expect(
      createPhrasingPort(config, { fetch: async () => reply() })!.phrase(
        payload,
        'en',
      ),
    ).rejects.toThrow(/^Phrasing unavailable$/);
  },
);
it('aborts a stalled request', async () => {
  const port = createPhrasingPort(config, {
    timeoutMs: 15,
    fetch: async (_url, init) =>
      new Promise((_, reject) =>
        init!.signal!.addEventListener('abort', () => reject(Error('aborted'))),
      ),
  })!;
  await expect(port.phrase(payload, 'en')).rejects.toThrow(
    'Phrasing unavailable',
  );
});
