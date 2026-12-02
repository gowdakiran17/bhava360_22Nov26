import { it, expect, vi } from 'vitest';
import https from 'node:https';
import { createServer } from 'node:http';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { readFileSync } from 'node:fs';
import { proxy } from '../apps/web/lib/consumer-proxy';
import { resolveLocale } from '../apps/web/lib/locale';
import { themeValues } from '../packages/ui/src/token-values';
// @ts-expect-error Native browser module shared with the service worker.
import { strategy, cacheable } from '../apps/web/public/sw-routes.js';
it('relays consumer requests and multiple cookies using the upstream host and visitor origin', async () => {
  const cookies = [
    '__Host-bhava-consumer=test; Path=/; HttpOnly; SameSite=Strict; Secure',
    'other=example; Path=/',
  ];
  const got: Record<string, unknown> = {};
  const stub = createServer(async (req, res) => {
    got.method = req.method;
    got.path = req.url;
    got.headers = req.headers;
    let body = '';
    for await (const chunk of req) body += chunk;
    got.body = body;
    res.writeHead(201, {
      'set-cookie': cookies,
      'cache-control': 'no-store',
      'content-type': 'application/json',
      connection: 'close',
    });
    res.end('{}');
  });
  stub.listen(0, '127.0.0.1');
  await once(stub, 'listening');
  try {
    const response = await proxy(
      new Request('http://web.example.test/consumer/session?a=1', {
        method: 'PATCH',
        headers: {
          host: 'web.example.test',
          origin: 'https://web.example.test',
          cookie: 'stub=one',
          'accept-language': 'kn',
          'content-type': 'application/json',
          'x-test-ip': '127.0.0.1',
          'x-other': 'omit',
        },
        body: '{"locale":"kn"}',
      }),
      'http://127.0.0.1:' + (stub.address() as AddressInfo).port,
      'x-test-ip',
    );
    expect(got).toMatchObject({
      method: 'PATCH',
      path: '/consumer/session?a=1',
      body: '{"locale":"kn"}',
      headers: {
        host: '127.0.0.1:' + (stub.address() as AddressInfo).port,
        'content-type': 'application/json',
        origin: 'https://web.example.test',
        cookie: 'stub=one',
        'accept-language': 'kn',
        'x-test-ip': '127.0.0.1',
      },
    });
    expect(got.headers).not.toHaveProperty('x-other');
    expect(response.status).toBe(201);
    expect(response.headers.getSetCookie()).toEqual(cookies);
    expect(response.headers.has('connection')).toBe(false);
    expect(await response.text()).toBe('{}');
  } finally {
    stub.close();
    await once(stub, 'close');
  }
});
it('uses the upstream TLS name and port-aware API Host while forwarding the visitor Origin', async () => {
  const transport = vi.spyOn(https, 'request').mockImplementationOnce(() => {
    throw new Error('Test transport intercepted');
  });
  try {
    await proxy(
      new Request('https://web.example.test/consumer/flags', {
        headers: {
          host: 'web.example.test',
          origin: 'https://web.example.test',
        },
      }),
      'https://api.example.test:8443',
    );
    expect(transport).toHaveBeenCalledWith(
      new URL('https://api.example.test:8443'),
      expect.objectContaining({
        servername: 'api.example.test',
        headers: expect.objectContaining({
          host: 'api.example.test:8443',
          origin: 'https://web.example.test',
        }),
      }),
      expect.any(Function),
    );
  } finally {
    transport.mockRestore();
  }
});
it('localizes an unavailable upstream', async () => {
  const r = await proxy(
    new Request('http://localhost/consumer/flags', {
      headers: { 'accept-language': 'kn' },
    }),
    '',
  );
  expect(r.status).toBe(503);
  expect(await r.json()).toMatchObject({
    error: 'unavailable',
    message: expect.stringMatching(/[ಀ-೿]/),
  });
});
it('resolves the locale in request order', () => {
  expect(resolveLocale('kn', 'en', 'hi')).toBe('kn');
  expect(resolveLocale('fr', 'hi', 'kn')).toBe('hi');
  expect(resolveLocale(null, null, 'fr,kn-IN,en')).toBe('kn');
  expect(resolveLocale(null, null, 'hi;q=0.2,en;q=0.8')).toBe('en');
  expect(resolveLocale(null, null, 'es')).toBe('en');
});
it('reads the exact manifest and browser palette', () => {
  const css = readFileSync('packages/ui/src/tokens.css', 'utf8');
  expect(themeValues(css, 'light')).toEqual({
    page: '#FFF7E6',
    accent: '#5A2E5E',
  });
  expect(themeValues(css, 'dark').page).toBe('#120E22');
});
it.each([
  ['/consumer/flags', 'GET', 'navigate', 'network'],
  ['/consumer', 'GET', 'cors', 'network'],
  ['/', 'POST', 'navigate', 'network'],
  ['https://other.test/_next/static/a', 'GET', 'cors', 'network'],
  ['/', 'GET', 'navigate', 'navigation'],
  ['/_next/static/a.js', 'GET', 'cors', 'static'],
  ['/icons/icon.png', 'GET', 'cors', 'installed'],
  ['/favicon.ico', 'GET', 'cors', 'installed'],
  ['/misc', 'GET', 'cors', 'network'],
])('selects a worker strategy for %s %s %s', (path, method, mode, result) => {
  const origin = 'https://web.example.test';
  expect(
    strategy({ url: new URL(path, origin).href, method, mode }, origin),
  ).toBe(result);
});
it('never caches HTML, redirects or errors as assets', () => {
  for (const type of ['text/html; charset=utf-8', 'application/xhtml+xml'])
    expect(
      cacheable(new Response('', { headers: { 'content-type': type } })),
    ).toBe(false);
  expect(cacheable(new Response('missing', { status: 404 }))).toBe(false);
  expect(
    cacheable(new Response('', { headers: { 'content-type': 'text/css' } })),
  ).toBe(true);
});
