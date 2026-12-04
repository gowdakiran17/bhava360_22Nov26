# Render hosting

The root Blueprint defines two Singapore Starter web services. Both use Node
22 from `.nvmrc`, build from the monorepo root, and serve `/` as a health check.
Render supplies `PORT` and Next.js sets `NODE_ENV`. The existing API and database
are managed separately. Keep Vercel serving the current domains until cutover.

| Service | Dashboard environment variables |
| --- | --- |
| `bhava360-22nov26-test-web` | `API_ORIGIN`, `APP_ENV`, `APP_DISPLAY_NAME`, `TRUSTED_CLIENT_IP_HEADER` |
| `bhava360-22nov26-test-admin` | None for the current admin app |

Set `API_ORIGIN` to the HTTPS origin of the existing Render API service
`bhava360-22nov26-test-api`. The web app forwards same-origin `/consumer/*`
requests there. Set `APP_ENV` for the intended environment and use
`APP_DISPLAY_NAME` to override the default brand if needed. Configure
`TRUSTED_CLIENT_IP_HEADER` only with an ingress that overwrites the header and
prevents clients from supplying its value. Otherwise leave it unset.

1. Get Kiran's approval before creating the two Starter services. Budget about
   US$7 per month for each.
2. In Render, create a Blueprint from this repository's `main` branch after
   the PR lands. Supply the web settings in Render. Automatic deploys are off,
   so use manual deploys for subsequent releases.
3. Check both Render URLs over HTTPS. Confirm that each root page loads and
   that a read-only web `/consumer/*` request reaches the existing API. The API
   accepts consumer mutations only from the exact `WEB_ORIGIN`, so verify the
   full consumer flow after the origin is switched.
4. At cutover, add the public domain to the web service and the separate admin
   subdomain to the admin service. Point their DNS records to the targets shown
   in Render and confirm TLS for both. If the public origin changes, coordinate
   the existing API's `WEB_ORIGIN` update with the switch. If the staff API
   origin allowlist uses the admin hostname, coordinate its `ADMIN_ORIGIN`
   update as well. Verify the routes on both custom domains. For rollback,
   restore the prior DNS records and any API origin settings changed at cutover.
