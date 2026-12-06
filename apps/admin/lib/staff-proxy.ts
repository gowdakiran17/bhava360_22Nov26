import http from 'node:http';
import https from 'node:https';
import { Readable } from 'node:stream';

export async function staffProxy(path: string, method: 'GET' | 'POST', incoming: Headers, body?: Request['body']) {
  const unavailable = () => Response.json({ error: 'Staff service unavailable' }, {
    status: 503, headers: { 'Cache-Control': 'no-store' },
  });
  try {
    const admin = new URL(process.env.ADMIN_ORIGIN ?? '');
    const upstream = new URL(process.env.API_ORIGIN ?? '');
    if (!['http:', 'https:'].includes(upstream.protocol) || !path.startsWith('/staff/')) return unavailable();

    const origin = incoming.get('origin');
    if ((origin !== null && origin !== admin.origin) || (method === 'POST' && origin !== admin.origin))
      return Response.json({ error: 'Origin refused' }, { status: 403, headers: { 'Cache-Control': 'no-store' } });

    const headers: Record<string, string> = { host: admin.host, origin: admin.origin };
    for (const key of ['cookie', 'content-type', 'user-agent', 'x-staff-csrf']) {
      const value = incoming.get(key);
      if (value !== null) headers[key] = value;
    }

    const client = upstream.protocol === 'https:' ? https : http;
    return await new Promise<Response>((resolve, reject) => {
      const request = client.request(upstream, {
        path,
        method,
        headers,
        ...(upstream.protocol === 'https:' ? { servername: upstream.hostname } : {}),
      }, response => {
        const forwarded = new Headers({ 'Cache-Control': 'no-store' });
        for (const key of ['content-type', 'set-cookie', 'x-staff-csrf', 'x-staff-role', 'x-staff-flags-environment']) {
          const header = response.headers[key];
          for (const value of Array.isArray(header) ? header : header ? [header] : [])
            forwarded.append(key, value);
        }
        const status = response.statusCode ?? 502;
        if ([204, 205, 304].includes(status)) {
          response.resume();
          resolve(new Response(null, { status, headers: forwarded }));
        } else {
          resolve(new Response(Readable.toWeb(response) as ReadableStream<Uint8Array>, { status, headers: forwarded }));
        }
      });
      request.setTimeout(15000, () => request.destroy(new Error('Staff upstream timed out')));
      request.on('error', reject);
      if (!body) {
        request.end();
        return;
      }
      const stream = Readable.fromWeb(body as import('node:stream/web').ReadableStream<Uint8Array>);
      stream.on('error', error => request.destroy(error));
      request.on('close', () => stream.destroy());
      stream.pipe(request);
    });
  } catch {
    return unavailable();
  }
}
