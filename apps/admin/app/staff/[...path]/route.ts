import { staffProxy } from '../../../lib/staff-proxy';

export const dynamic = 'force-dynamic';

async function handle(request: Request) {
  const { pathname, search } = new URL(request.url);
  return staffProxy(pathname + search, request.method === 'POST' ? 'POST' : 'GET', request.headers, request.body);
}

export { handle as GET, handle as POST };
