import http from 'node:http';
import https from 'node:https';
import { Readable } from 'node:stream';

const read = new Set(['/staff/dashboard', '/staff/users', '/staff/kb', '/staff/flags', '/staff/audit']);
const post = new Set(['/staff/login', '/staff/verify', '/staff/inspector', '/staff/ai']);
const staffCookies = new Set(['__Host-bhava-staff', '__Host-bhava-staff-login', '__Host-bhava-staff-device']);

function failure(status: number) {
  return new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });
}

function isStaffCookie(pair: string) {
  return staffCookies.has(pair.split('=', 1)[0].trim());
}

export async function staffProxy(req: Request, target = process.env.STAFF_API_ORIGIN) {
  const url = new URL(req.url);
  const reading = read.has(url.pathname);
  if (!reading && !post.has(url.pathname)) return failure(404);
  if (req.method !== (reading ? 'GET' : 'POST')) return failure(405);
  if (!target) return failure(503);

  try {
    const upstream = new URL(target);
    if (
      !['http:', 'https:'].includes(upstream.protocol) ||
      upstream.username || upstream.password || upstream.pathname !== '/' ||
      upstream.search || upstream.hash || upstream.host === url.host
    ) return failure(503);

    // Route the connection to the API and preserve the browser authority for its staff guard.
    const headers: Record<string, string> = { host: req.headers.get('host') ?? url.host };
    for (const name of ['origin', 'user-agent', 'content-type', 'x-staff-csrf']) {
      const value = req.headers.get(name);
      if (value !== null) headers[name] = value;
    }
    const cookies = req.headers.get('cookie')?.split(';').map(pair => pair.trim()).filter(isStaffCookie);
    if (cookies?.length) headers.cookie = cookies.join('; ');

    const client = upstream.protocol === 'https:' ? https : http;
    return await new Promise<Response>((resolve, reject) => {
      const call = client.request(upstream, {
        path: url.pathname + url.search,
        method: req.method,
        headers,
        signal: req.signal,
        ...(upstream.protocol === 'https:' ? { servername: upstream.hostname } : {}),
      }, response => {
        const status = response.statusCode ?? 502;
        if (status >= 300 && status < 400) {
          response.resume();
          resolve(failure(503));
          return;
        }
        const outgoing = new Headers({ 'Cache-Control': 'no-store' });
        for (const name of ['content-type', 'vary', 'x-content-type-options']) {
          const value = response.headers[name];
          if (typeof value === 'string') outgoing.set(name, value);
        }
        for (const cookie of response.headers['set-cookie'] ?? []) {
          if (isStaffCookie(cookie)) outgoing.append('Set-Cookie', cookie);
        }
        if (status === 204 || status === 205) {
          response.resume();
          resolve(new Response(null, { status, headers: outgoing }));
          return;
        }
        resolve(new Response(Readable.toWeb(response) as ReadableStream<Uint8Array>, { status, headers: outgoing }));
      });
      call.setTimeout(15000, () => call.destroy());
      call.on('error', reject);
      if (req.body) {
        const body = Readable.fromWeb(req.body as import('node:stream/web').ReadableStream<Uint8Array>);
        body.on('error', error => call.destroy(error));
        call.on('close', () => body.destroy());
        body.pipe(call);
      } else call.end();
    });
  } catch {
    return failure(503);
  }
}
