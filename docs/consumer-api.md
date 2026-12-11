# Consumer API

Expose /consumer/* on the WEB_ORIGIN host through a same-origin reverse proxy to apps/api. On Vercel, set API_ORIGIN to the Render API origin. The proxy uses its host for HTTP routing and its hostname for TLS, while forwarding the browser’s Origin and cookies. On the API service, set WEB_ORIGIN to the public web origin. The API checks Host against API_ORIGIN when configured, otherwise against Render’s RENDER_EXTERNAL_URL. Mutations require Origin to match WEB_ORIGIN exactly. Route staff traffic separately. The API issues a host-only __Host-bhava-consumer cookie with Path=/, Secure, HttpOnly, SameSite=Strict and a sliding 30-day lifetime. Authenticated requests renew both the server expiry and browser cookie. Use HTTPS for browser development. Only keyed token digests reach the consumer sessions table. Staff authorization must use its own session table and cookie.

For local development, supply DATABASE_URL for local Postgres, API_ORIGIN for the API listener, WEB_ORIGIN for the web app, and APP_ENV. Development and test can use a process-local key when both API and web origins are loopback. Restarting with that fallback invalidates sessions and pending codes. For hosted use and stable keys across restarts or workers, inject the same SESSION_SECRET of at least 32 characters into every API worker. Use the documented local migration and development seed commands. For a trusted ingress that overwrites incoming client-IP headers, configure TRUSTED_CLIENT_IP_HEADER to that header's name. Only configure it if clients cannot access the backend directly or supply its value. Otherwise all clients share a conservative IP bucket. Responses are uncached and errors include a stable key and a translated message. Before login the API reads Accept-Language; after login it uses the session locale.

| Method and path under /consumer | Request and result |
|---|---|
| POST /otp/request | Send channel (phone or email) and identifier. A 202 acknowledges the request. Only in APP_ENV=test, a code issued to a seeded fixture is also returned as test_code. Ten-digit Indian numbers normalize to +91 and emails to lowercase. A 429 includes the wait in seconds in both Retry-After and retry_after_seconds. Test-mode fixture phones use a five-second resend cooldown and separate fixed five-minute buckets of eight requests per number and 40 per ingress. All other OTP limits are unchanged. |
| POST /otp/verify | Send channel, identifier, six-digit code and optional locale. Success returns authenticated and sets the cookie. |
| GET or PATCH /session | Read locale and active_profile_id. PATCH accepts locale (en, kn or hi). |
| POST /logout or /logout-all | Revoke the current session or all of the user's sessions and clear the current cookie. |
| GET /report-area?area=career, love-marriage, money, health, numerology or western | Read a localized report for the active profile. Optional lang is en, kn or hi. The response includes public readings only, with an availability reason when the feed is absent. Test sessions can pin the civil date with date=YYYY-MM-DD. |
| GET /places?q=prefix | Search villages, towns and cities with two or more characters. Returns up to 20 matches with a qualified label, localized name, coordinates, IANA zone and a selection payload. |
| GET or POST /consents | Read recorded decisions or submit consent_version and booleans for adult, terms, birthDetails, ai, updates and analytics. The first three must be true. Omitted optional choices are recorded as false. |
| GET or POST /profiles | List owned active profiles or create one with display_name, local_date, local_time, time_precision, a place selection, relation and optional gender. For another adult, set adult_permission. |
| GET, PATCH or DELETE /profiles/{id} | Read, update or soft-delete an owned profile. Deletion also clears active selection in other sessions. |
| POST /profiles/{id}/switch | Persist active selection for the current session. |
| POST /ask | Send question and optional threadId. Returns localized answer, profile-local timing, threadId, answerId and remaining question allowance. Accepts lang and a test-only date pin. |
| POST /ask/other-dates | Send question for the active profile. Returns supportive dates and UTC windows for the first two of the next seven civil days. Pass the returned nextOffset and baseDate as offset and baseDate for each subsequent batch. The client ranks the results and shows up to three. Accepts lang and a test-only date pin. |
| GET /ask/history | Lists the active profile’s latest 20 questions. An optional thread query parameter returns that owned thread’s read-only transcript. |
| DELETE /ask/history?profile={id} | Deletes the active profile’s Ask threads and their messages. |
| POST /feedback | Send threadId, answerId and category (ask-useful or ask-not-useful). Records one vote per owned answer. New votes are limited to ten per minute per account. The feedback body stores only the thread ID. |
| GET /transits?view=areas | Returns approved area readings for the active profile for today, this week and this month, plus upcoming chapter boundaries where birth time is available. Uses the same session, module flag and test date rules as Chart. |

Known and approximate times use the gazetteer's IANA zone. Unknown time uses local noon with its own precision flag. Skipped local times return 400. Repeated local times return 409 with chooseTime; resubmit with disambiguation set to earlier or later. The historical test uses New York's November 2020 fold. Non-birth edits retain the stored UTC instant. Three live profiles are allowed on the free plan; an active Plus entitlement lifts that cap pending the owner decision.

## Birthplace search

`GET /consumer/places` ranks exact names and aliases first, then normalized prefixes, then one-edit spelling matches. Within each tier it prefers India, administrative seats and population. Kannada and Hindi names appear when available. The qualified label includes taluk or district, state and country when those fields apply.

For profile creation or a change of birthplace, send the result's `selection` fields alongside the birth details. A selection contains either `place_id` for an existing row or `place: { geoname_id }` for a GeoNames result. The API reads the indexed coordinates and IANA zone and records the selected location in Postgres. To save a pin or typed coordinates, send `place: { latitude, longitude }` with decimal degrees. The API rounds to five decimals and resolves a time zone offline. The picker also accepts a nearby named town.

`pnpm --filter @bhava360/api build` builds `apps/api/.next/geonames.sqlite`. The builder uses populated places from `IN.zip`, non-India places from `cities500.zip`, administration from `IN.txt`, `admin1CodesASCII.txt` and `admin2Codes.txt`, and metadata from `countryInfo.txt`, `timeZones.txt` and `alternatenames/IN.zip`. It requires `curl` and `unzip` and reuses files in `scripts/geonames/cache` or the directory specified by `GEONAMES_CACHE`. Preserve that directory to repeat a build from the same dump snapshots. `GEONAMES_SKIP_DOWNLOAD=1` builds the checked-in text fixture without downloading dumps for CI and local verification. Only the API build generates the index. The builder logs the selected data mode, place count and index size, and warns before using the fixture when the full index cannot be generated. [GeoNames downloads](https://download.geonames.org/export/dump/) · [GeoNames](https://www.geonames.org/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [OpenStreetMap attribution](https://www.openstreetmap.org/copyright)

## Fixture delivery

The phone and email port currently delivers only to an in-process fixture mailbox. Use APP_ENV=development or test and rerun the synthetic seed after upgrading an issue 02 development database. Only the five allowlisted normalized identifiers per channel bound to the corresponding seeded user IDs can receive codes. Automated tests read the mailbox directly. Only the 202 body from POST /otp/request can include test_code, and only in APP_ENV=test after issuance to a seeded fixture. Development and non-fixture acknowledgements contain only accepted: true. Codes are excluded from headers and logs. Staging, production and unspecified environments return 503 from both OTP operations. Live providers and non-fixture sign-in await the provider decision.

Codes expire after ten minutes, allow five mismatches and are replaced on resend after thirty seconds. Consuming a code and creating its session share a transaction. Separate ten-minute request and verify budgets allow six requests or twenty verifications per identifier and thirty requests or sixty verifications per IP. Exceeding a budget or resending early returns 429. PostgreSQL enforces shared budgets across API instances; only digests reach limit rows. Expired challenge and session retention follows the database retention guidance.

Migration 002 turns module.numerology off across environments on both fresh installs and issue 02 upgrades. Numerology is scheduled for R2.

### GET /consumer/home?period=today|week|month

Requires the Secure consumer session cookie and an active, owned, undeleted
profile. The session determines the language. POST to the existing profile
switch route before requesting another person's feed. Responses are private
and sent with `Cache-Control: no-store`. An absent session returns 401, an
absent active profile 409 and an invalid period 400. A test session may pin a
civil date with `date=YYYY-MM-DD` (local noon). Other environments reject a pin.

The response identifies the active profile, localized city, IANA zone, civil
date, current instant and inclusive local period bounds. With `module.vedic`
disabled, `feed` is null. Home uses the Vedic composer with empty history.
Western and numerology contribute no signals in this release.

| Feed field | Source and availability |
| --- | --- |
| headline, reading, why | Period headline and Vedic reading anchored by an available chapter or natal contact. The optional explanation names the mover and life area |
| areas | Career, money and love-marriage mapped to Work, Money and Relationships. Approved chapter, area-specific transit and natal sentences. Each row carries its own balance of supportive and cautionary chips, with a nullable tone and explanation |
| strip, bestDays, bestDaysLine, goGentlyDay, highlights | Composer's week dates, daily tones, recommendations and dated month lines |
| times | Selected best window with an available area of focus, merged avoidance windows and public timing lines. A supportive hora is labelled generically unless its ruler is known |
| panchang | Current tithi and end, nakshatra and yoga and their starts, sunrise and sunset. Optional context relates the current star ruler to the birth star. Instants are formatted in the profile's place zone |
| life, addBirthTime | Active stable Maha and Antar, natural boundaries where precise, projected themes including eligible Antar house-lord readings, focus, and the composer's precision prompt |
| ahead | Up to three future dated highlights on Today |

Production reading IDs require an approved catalogue overlay. Test runs can
approve IDs of the calculated fixture signals in memory. No session history
or feedback is written. Week activity words, month halves, the detail
worksheet and undated future events have no public engine projection.


### Planning and Festivals

Planning reads `GET /consumer/session` and `GET /consumer/profiles`, then
`GET /consumer/planner` for the active profile’s calendar and daily guidance.
`GET /consumer/planner-dates?activity=plannerVehicle&from=YYYY-MM-DD` returns
approved public choices for up to three civil days and a `next` cursor when the
month has more dates. The client requests this separately for the selected activity
and stops once it has three eligible dates. Unavailable activities have an empty
result. Use `date` to pin the civil day in the test environment.

Festivals uses the same profile bootstrap, then `GET /consumer/festivals` with
an optional `month=YYYY-MM` and `calendarProfile=amanta|purnimanta`. Festival facts are reused for the same month and
observer. Planning and Home reuse deterministic chart facts for the same profile
inputs and calendar period. Session checks, rule approval, feature flags and AI
consent are evaluated for each request.

Panchang accepts `date=YYYY-MM-DD` in every environment within five years of the
profile’s current civil date. A selected date uses local noon. The separate
`pin=YYYY-MM-DD` parameter retains test-only local-noon behavior. Hora and
Choghadiya slots contain UTC bounds and are displayed in the profile’s zone.

| Route | Response |
| --- | --- |
| GET /consumer/panchang-plus | `view=travel` provides seven civil days of travel and pause windows in two-day batches. Pass the `next` cursor as `from`. `view=yogas` provides dated Sarvartha Siddhi and Amrita Siddhi intervals over the next 30 civil days. |
| GET /consumer/eclipses | The next two solar and two lunar eclipses with UTC contacts, maximum, local visibility and the traditional sutak interval for visible eclipses. |
