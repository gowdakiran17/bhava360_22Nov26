import { staffProxy } from '../../../lib/staff-proxy';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function handle(request: Request) {
  return staffProxy(request);
}

export { handle as GET, handle as POST };
