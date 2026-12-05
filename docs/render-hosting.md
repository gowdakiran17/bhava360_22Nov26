# Render free-plan TEST stack

All resources use the **Free** plan in Singapore. The root `render.yaml`
defines Node 22 web and admin services and the test Postgres instance. The
existing API remains dashboard-managed so a Blueprint sync cannot replace it
or create a suffixed duplicate. Use manual deploys for all three services.

| Resource | Render name | Configuration |
| --- | --- | --- |
| Postgres | `bhava360-22nov26-test-db` | Database and user both `bhava360` |
| Consumer web | `bhava360-22nov26-test-web` | Node 22, `/health`, `APP_ENV=test`, `API_ORIGIN=https://bhava360-22nov26-test-api.onrender.com`; supply `APP_DISPLAY_NAME` when creating the service |
| Admin | `bhava360-22nov26-test-admin` | Node 22, `/health`, `APP_ENV=test`; the Blueprint supplies `DATABASE_URL` from the test database for bootstrap |
| Existing API | `bhava360-22nov26-test-api` (`srv-dc7tlqtg1s2s73842h90`) | Node 22, `/health`; dashboard settings below |

## Creation and cutover order

1. Create the empty Free Postgres first in the Render dashboard using the
   name, region, database and user above. The bootstrap uses Render's internal
   network.
2. After this PR merges, plan the Blueprint from the repository root with
   `render ea blueprints create --branch main --existing-resources adopt --auto-sync false`.
   Confirm the plan keeps the exact database from step 1 and creates the
   two Free web services. Obtain Kiran’s direct approval for the bootstrap
   before applying the Blueprint because Render may start the admin service
   immediately. Supply `APP_DISPLAY_NAME` when approving the plan.
   See [Render's Blueprint creation steps](https://render.com/docs/infrastructure-as-code).
   Leave `TRUSTED_CLIENT_IP_HEADER`
   unset because the web proxy forwards only same-origin `/consumer/*`
   requests and Render's header cannot be assumed to overwrite client input.
3. Kiran updates the existing API in the Render dashboard using the settings
   below, then manually redeploys it.
4. Confirm the admin service starts with the Blueprint command and that the
   three migration ledger rows and five synthetic users are present. If the
   admin service has yet to deploy, deploy it manually.
5. Open `/health` on the web and admin origins and confirm HTTP 200 with
   `{"status":"ok"}`. Confirm the existing API's `/health` also returns 200.
   From the web origin, sign in with fixture phone `9000000001` using the
   test sign-in flow. In the browser network panel verify that a
   `/consumer/*` request (for example, `GET /consumer/session`) succeeds
   through the Render web origin.

The browser talks only to the web origin. The web route
`apps/web/app/consumer/[...path]` proxies `/consumer/*` to `API_ORIGIN`.
The API issues a host-only `__Host-bhava-consumer` cookie through the web
origin and accepts consumer mutations only when the request's `Origin`
equals `WEB_ORIGIN` exactly. Switch `WEB_ORIGIN` to the Render web URL
before testing sign-in.

## Consumer web build

The web build installs both workspace dependency closures because Next.js
type-checks API source that imports `@bhava360/core`.

```sh
corepack enable && corepack prepare pnpm@10.32.1 --activate && pnpm install --frozen-lockfile --prod=false --filter @bhava360/web... --filter @bhava360/api... && pnpm --filter @bhava360/web build
```

## Existing API dashboard settings

Use the Node runtime, Singapore region, Free plan, `NODE_VERSION=22` and
manual deploys (turn auto deploy off). Build from the repository root.

```sh
corepack enable && corepack prepare pnpm@10.32.1 --activate && pnpm install --frozen-lockfile --prod=false --filter @bhava360/api... && pnpm --filter @bhava360/api build
```

```sh
cd apps/api && node_modules/.bin/next start --hostname 0.0.0.0 --port $PORT
```

In the API dashboard, set `DATABASE_URL` by copying the new Postgres
instance's **Internal Database URL** directly from its dashboard. Set
`WEB_ORIGIN` and `ADMIN_ORIGIN` to the exact HTTPS origins Render assigned the
web and admin services, respectively. Use two different origins with no
trailing slash or path. Keep `APP_ENV=test`, the existing AI settings, and
the existing `SESSION_SECRET` and `ADMIN_SESSION_SECRET`. Each session secret
must be at least 32 characters, and their values must differ.

Keep all sensitive values in the dashboard. Dashboard-only variable names
include `DATABASE_URL`, `SESSION_SECRET`, `ADMIN_SESSION_SECRET`,
`ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, `RESEND_API_KEY`,
`ADMIN_BOOTSTRAP_OWNER_EMAIL`, `ADMIN_BOOTSTRAP_PASSWORD`, `RAZORPAY_KEY_ID`,
`RAZORPAY_KEY_SECRET`, and any other configured AI or mail provider key.

## One-time migration and fixture seed

Run this procedure only after Kiran directly approves it and only for the
new, empty `bhava360-22nov26-test-db` backing the `APP_ENV=test` API. Never
run it for production. The repo's `pnpm db:migrate` CLI remains loopback-only.

The admin service runs `node scripts/render-test-bootstrap.mjs` before starting
Next. Its build installs the database workspace dependencies to make the
existing Postgres client available. The script uses the internal
`DATABASE_URL` supplied by the Blueprint. It proceeds only with
`APP_ENV=test`, a connected database named `bhava360`, and a missing or empty
`public.bhava_migrations` ledger. It applies migrations 001 through 003
and records versions 1 through 3 in one transaction, then runs
`scripts/render-test-seed.sql` in a separate transaction. Later starts skip
the bootstrap once the ledger has rows.

After the admin service starts successfully and the three ledger rows and five
synthetic users are present, the admin start command can return to plain Next.

```sh
cd apps/admin && node_modules/.bin/next start --hostname 0.0.0.0 --port $PORT
```

### Manual psql reference

The original psql plan is below for environments that can reach the external
endpoint. If the bootstrap reports a seed failure after committing migrations,
retry only `scripts/render-test-seed.sql` in a transaction against the approved
test database.

From the repository root on a machine with Bash and `psql`, verify the
resource name in the Render dashboard. Copy its **External Database URL**
into the shell variable using silent input below. Keep shell tracing off and
keep the URL out of shell history, logs, and files. Run this in a private
shell because the client receives the expanded connection argument.

```bash
set +x
IFS= read -rs RENDER_TEST_DB_URL
```

```bash
(
  set -e
  : "${RENDER_TEST_DB_URL:?Load the external URL in this shell first}"
  export PGSSLMODE=require
  psql -X --dbname="$RENDER_TEST_DB_URL" --set=ON_ERROR_STOP=1 --single-transaction \
    --command="SELECT pg_advisory_xact_lock(hashtext('bhava360.db.migrations'))" \
    --command='CREATE TABLE IF NOT EXISTS bhava_migrations (version integer PRIMARY KEY)' \
    --file=packages/db/drizzle/001.up.sql \
    --command='INSERT INTO bhava_migrations VALUES (1)' \
    --file=packages/db/drizzle/002.up.sql \
    --command='INSERT INTO bhava_migrations VALUES (2)' \
    --file=packages/db/drizzle/003.up.sql \
    --command='INSERT INTO bhava_migrations VALUES (3)'
  psql -X --dbname="$RENDER_TEST_DB_URL" --set=ON_ERROR_STOP=1 --single-transaction \
    --file=scripts/render-test-seed.sql
)
unset RENDER_TEST_DB_URL
```

The migration and ledger updates commit together. The separate fixture seed
runs only after the migration succeeds. If that seed fails after the migration
commits, retry just the seed transaction. The seed contains only the five
synthetic people and example.test staff fixtures. After seeding, remove all
external IP ranges in the database dashboard to allow only internal access.

### Local verification

Use the test suite's embedded Postgres on loopback and create two empty
databases. Run the migration and seed block above on the first database
with a loopback URL and `sslmode=disable` for the disposable server. Run
`pnpm db:migrate` with the second loopback URL in `DATABASE_URL`. Compare
`pg_dump --schema-only --schema=public --no-owner --no-privileges` between
the databases, omitting the random `\restrict` and `\unrestrict` lines
that newer clients emit. Query `SELECT version FROM bhava_migrations ORDER BY version`
in both and expect rows 1, 2, and 3. Dump the first database with
`pg_dump --data-only --schema=public` before and after replaying just the
seed transaction to check idempotence.

This check passed on embedded Postgres 18.7. The schemas and ledger
matched, the seed produced five users, six profiles, ten identities and
six staff users, and replaying it left the data dump unchanged.

## Free-plan limits and rollback

Free web services sleep after about 15 minutes idle and the first request can
take up to a minute. A first visit can incur two cold starts when both web and
API are asleep. The web proxy gives the upstream 15 seconds, so a consumer
request can time out during the API cold start. Retry once the API is awake.
All free web services in the workspace share about 750 instance hours per
month. Free Postgres has 1 GB storage and 256 MB RAM, expires 30 days after
creation, and is limited to one Free Postgres instance per workspace.
See [Render's Free limits](https://render.com/docs/free).

Keep the Vercel project untouched until Kiran cuts over. Render serves the
test stack after cutover. Keep the old database untouched throughout. To
roll back, restore the previous routing and the prior API dashboard
connection and origin settings, then manually redeploy the API.
