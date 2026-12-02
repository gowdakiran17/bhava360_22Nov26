import http from 'node:http';
import https from 'node:https';
import { Readable } from 'node:stream';
import { catalogue } from '@bhava360/i18n';
import { resolveLocale } from './locale';

const hop = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'proxy-connection',
]);
function excluded(headers: Headers) {
  return new Set([
    ...hop,
    ...(headers.get('connection') || '')
      .toLowerCase()
      .split(',')
      .map((v) => v.trim()),
  ]);
}
export async function proxy(
  req: Request,
  origin = process.env.API_ORIGIN,
  ipHeader = process.env.TRUSTED_CLIENT_IP_HEADER,
) {
  const url = new URL(req.url);
  const locale = resolveLocale(
    url.searchParams.get('lang'),
    req.headers.get('cookie')?.match(/(?:^|;\s*)bhava-lang=([^;]*)/)?.[1],
    req.headers.get('accept-language') || '',
  );
  const unavailable = () =>
    Response.json(
      { error: 'unavailable', message: catalogue(locale).unavailable },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  if (!origin) return unavailable();
  try {
    const upstream = new URL(origin);
    const headers: Record<string, string> = {};
    const blocked = excluded(req.headers);
    for (const key of [
      'host',
      'origin',
      'cookie',
      'content-type',
      'accept-language',
      ...(ipHeader ? [ipHeader.toLowerCase()] : []),
    ]) {
      const value = req.headers.get(key);
      if (value !== null && !blocked.has(key)) headers[key] = value;
    }
    if (!headers.host) return unavailable();

    const client = upstream.protocol === 'https:' ? https : http;
    return await new Promise<Response>((resolve, reject) => {
      const call = client.request(
        upstream,
        {
          method: req.method,
          path: url.pathname + url.search,
          headers,
          signal: req.signal,
          ...(upstream.protocol === 'https:'
            ? { servername: upstream.hostname }
            : {}),
        },
        (res) => {
          const forwarded = new Headers(),
            omitted = excluded(
              new Headers({ connection: res.headers.connection || '' }),
            );
          for (const key of ['content-type', 'cache-control', 'set-cookie']) {
            if (omitted.has(key)) continue;
            const value = res.headers[key];
            for (const item of Array.isArray(value)
              ? value
              : value
                ? [value]
                : [])
              forwarded.append(key, item);
          }
          const status = res.statusCode || 502;
          if (status === 204 || status === 205 || status === 304) {
            res.resume();
            resolve(new Response(null, { status, headers: forwarded }));
          } else
            resolve(
              new Response(Readable.toWeb(res) as ReadableStream<Uint8Array>, {
                status,
                headers: forwarded,
              }),
            );
        },
      );
      call.setTimeout(15000, () => call.destroy(new Error('Upstream timeout')));
      call.on('error', reject);
      if (req.body) {
        const body = Readable.fromWeb(
          req.body as import('node:stream/web').ReadableStream<Uint8Array>,
        );
        body.on('error', (error) => call.destroy(error));
        call.on('close', () => body.destroy());
        body.pipe(call);
      } else call.end();
    });
  } catch {
    return unavailable();
  }
}
