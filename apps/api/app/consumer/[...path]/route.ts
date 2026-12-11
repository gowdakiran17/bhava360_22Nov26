import { randomBytes } from 'node:crypto';
import { createPhrasingPort } from '@bhava360/ai';
import { Pool } from 'pg';
import { consumer } from '../../../src/consumer/api';
import { FixtureMailbox } from '../../../src/consumer/otp';

const phrasingPort = createPhrasingPort(process.env);
const mailbox = new FixtureMailbox();
let pool: Pool | undefined;
let localSecret: string | undefined;
function loopback(origin: string | undefined) {
  const url = origin && URL.canParse(origin) ? new URL(origin) : undefined;
  return url && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
}

async function handle(request: Request) {
  const {
    WEB_ORIGIN,
    ADMIN_ORIGIN,
    DATABASE_URL,
    SESSION_SECRET,
    APP_ENV,
    TRUSTED_CLIENT_IP_HEADER,
  } = process.env;
  const apiOrigin = process.env.API_ORIGIN || process.env.RENDER_EXTERNAL_URL;
  const local = (APP_ENV === 'development' || APP_ENV === 'test') &&
    loopback(WEB_ORIGIN) && loopback(apiOrigin);
  const secret = SESSION_SECRET ?? (local ? (localSecret ??= randomBytes(32).toString('hex')) : undefined);
  if (
    !apiOrigin ||
    !WEB_ORIGIN ||
    WEB_ORIGIN === ADMIN_ORIGIN ||
    !DATABASE_URL ||
    !secret ||
    secret.length < 32
  ) {
    return new Response(null, { status: 503 });
  }
  pool ??= new Pool({ connectionString: DATABASE_URL });
  return consumer(
    request,
    pool,
    {
      apiOrigin,
      webOrigin: WEB_ORIGIN,
      secret,
      environment: APP_ENV ?? '',
      delivery: mailbox,
    },
    TRUSTED_CLIENT_IP_HEADER
      ? (request.headers.get(TRUSTED_CLIENT_IP_HEADER) ?? undefined)
      : undefined,
    phrasingPort,
  );
}
export { handle as GET, handle as POST, handle as PATCH, handle as DELETE };
