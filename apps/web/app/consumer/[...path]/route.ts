import { proxy } from '../../../lib/consumer-proxy';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
function handle(req: Request) {
  return proxy(req);
}
export { handle as GET, handle as POST, handle as PATCH, handle as DELETE };
