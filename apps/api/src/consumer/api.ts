import { WrongOtpError } from './otp';
import { notificationOptions, receiveSupport } from './account-options';
import { submitAccountRequest } from './account-requests';
import { resolveFlagEnvironment } from '../flag-environment';
import { readPlace, searchPlaces } from './places';
import type { PhrasingPort } from '@bhava360/ai';
import type { Pool } from 'pg';
import { approvedCopy } from '../staff/kb';
import { createHash } from 'node:crypto';
import { calendarDate, calendarWindow, resolveBirth } from '@bhava360/core';
import { dailyCache } from './daily-cache';
import { isIP } from 'node:net';
import { catalogue } from '@bhava360/i18n';
import {
  ApiError,
  invalid,
  locale,
  text,
  transaction,
  uuid,
  type Body,
} from './common';
import { sessionLifetimeSeconds } from './session-lifetime';
import { OtpRateLimitError, otp, tokenHash, type Settings } from './otp';
import { babyNameNumerologyRule, buildBabyNames, checkBabyName, UnreadableBabyName } from './baby-names';
import { buildHome, type HomeProfile } from './home';
import { parseHomeInterests } from './home-life-areas';
import { buildChartAreas } from './chart-areas';
import { buildChart } from './chart';
import { buildChartDetails } from './chart-details';
import { buildChartTool, isChartToolView } from './chart-tools';
import { buildCompatibility } from './compatibility';
import { buildPlanner, buildPlannerDates } from './planner';
import { buildNewClothes } from './new-clothes';
import { buildEclipses } from './eclipses';
import { buildPanchangPlus } from './panchang-plus';
import { buildPanchang } from './panchang';
import { buildDasha } from './dasha';
import { buildTransits } from './transits';
import { AskRateLimitError, prepareAsk } from './ask-route';
import { askExtras } from './ask-extras';
import { buildFestivals } from './festivals';
import { buildDates } from './dates';
import { isBrandCategory } from './brands-data';
import { buildBrands } from './brands';
import { buildDecisions } from './decisions';
import { buildNameDecision } from './name-decision';
import { buildHouseCheck } from './house-check';
import { buildCityCheck } from './city-check';
import { prepareReport } from './reports-areas';
import { consents, profiles } from './profiles';

const cookie = '__Host-bhava-consumer';
const cachedDaily = dailyCache(8 * 1024 * 1024);
const portIds = new WeakMap<PhrasingPort, number>();
let nextPortId = 0;

const attributes = '; Path=/; HttpOnly; Secure; SameSite=Strict';
function sessionCookie(token: string) {
  return cookie + '=' + token + attributes + '; Max-Age=' + sessionLifetimeSeconds;
}

function json(
  value: unknown,
  status = 200,
  headers: Record<string, string> = {},
) {
  return Response.json(value, {
    status,
    headers: { 'cache-control': 'no-store', ...headers },
  });
}

export async function consumer(
  req: Request,
  pool: Pool,
  settings: Settings & { apiOrigin: string },
  peerIp?: string,
  phrasingPort?: PhrasingPort,
) {
  let language = req.headers.get('accept-language')?.slice(0, 2) ?? 'en';
  let renewal: string | undefined;
  try {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/consumer/'))
      throw new ApiError(404, 'missing');
    const expected = new URL(settings.webOrigin);
    const origin = req.headers.get('origin');
    if (
      req.headers.get('host') !== new URL(settings.apiOrigin).host ||
      (origin !== null && origin !== expected.origin) ||
      (req.method !== 'GET' && origin !== expected.origin)
    )
      throw new ApiError(403, 'denied');
    let body: Body = {};
    if (['POST', 'PATCH'].includes(req.method)) {
      try {
        const raw = await req.text();
        body = raw ? JSON.parse(raw) : {};
        if (!body || typeof body !== 'object' || Array.isArray(body))
          return invalid();
      } catch {
        return invalid();
      }
    }
    const segments = url.pathname.split('/').slice(2);
    const route = segments.join('/');
    if (
      req.method === 'POST' &&
      (route === 'otp/request' || route === 'otp/verify')
    ) {
      const result = await otp(
        pool,
        settings,
        route === 'otp/request' ? 'request' : 'verify',
        body,
        peerIp && isIP(peerIp) ? peerIp : 'shared-ingress',
      );
      if (result.mode === 'request') {
        return json(
          settings.environment === 'test' && result.code
            ? { accepted: true, test_code: result.code, resend_after_seconds: result.resendAfterSeconds }
            : { accepted: true },
          202,
        );
      }
      return json({ authenticated: true }, 200, {
        'set-cookie': sessionCookie(result.token),
      });
    }
    if (req.method === 'GET' && route === 'flags') {
      const env = resolveFlagEnvironment(settings.environment);
      return json(
        (
          await pool.query(
            'SELECT key,value FROM feature_flags WHERE environment=$1',
            [env],
          )
        ).rows,
      );
    }
    if (req.method === 'GET' && route === 'rule-copy') {
      const copy = await approvedCopy(
        pool,
        text(url.searchParams.get('entry')),
        locale(url.searchParams.get('locale') ?? 'en'),
      );
      if (!copy) throw new ApiError(404, 'missing');
      return json(copy);
    }
    if (req.method === 'GET' && route === 'places') {
      const query = text(url.searchParams.get('q'));
      return json(await searchPlaces(pool, query));
    }
    const token = req.headers
      .get('cookie')
      ?.split(/;\s*/)
      .find((s) => s.startsWith(cookie + '='))
      ?.slice(cookie.length + 1);
    if (!token || !/^[\w-]{43}$/.test(token)) throw new ApiError(401, 'signIn');
    const hash = tokenHash(settings, token);
    // Commit authenticated activity independently of the requested operation.
    // The operation checks the session again under lock to respect concurrent revocation.
    const renewed = await pool.query(
      `UPDATE sessions s SET expires_at = greatest(s.expires_at, clock_timestamp() + $2::int * interval '1 second')
       WHERE s.token_hash=$1 AND s.expires_at>clock_timestamp() AND s.revoked_at IS NULL
         AND EXISTS (SELECT FROM users u WHERE u.id=s.user_id AND u.deactivated_at IS NULL)`,
      [hash, sessionLifetimeSeconds],
    );
    if (!renewed.rowCount) throw new ApiError(401, 'signIn');
    renewal = sessionCookie(token);
    const response = await transaction(pool, async (db) => {
      const session = (
        await db.query(
          `SELECT s.id,s.user_id,s.locale,s.active_profile_id,s.expires_at FROM users u JOIN sessions s ON u.id=s.user_id
        WHERE s.token_hash=$1 AND s.expires_at>clock_timestamp() AND s.revoked_at IS NULL AND u.deactivated_at IS NULL FOR UPDATE OF u,s`,
          [hash],
        )
      ).rows[0];
      if (!session) throw new ApiError(401, 'signIn');
      language = session.locale;
      if (['ask/history', 'ask/other-dates', 'feedback'].includes(route)) return askExtras(db, session, req, url, route, body, settings.environment);
      const ask = route === 'ask' && req.method === 'POST';
      const nameCheck = req.method === 'POST' && route === 'baby-names/check';
      const preview = req.method === 'POST' && (route === 'baby-names' || route === 'compatibility');
      const reports = route === 'reports' || route === 'year-ahead' || route === 'report-area';
      const prediction = req.method === 'GET' && [
        'home', 'panchang', 'panchang-plus', 'eclipses', 'chart', 'brands', 'new-clothes',
        'compatibility', 'dasha', 'transits', 'baby-names', 'reports', 'year-ahead', 'report-area',
        'festivals', 'dates', 'planner', 'planner-dates', 'decisions',
      ].includes(route);
      if (ask || prediction || preview || nameCheck || (route === 'decisions' && req.method === 'POST')) {
        const requestedPeriod = url.searchParams.get('period');
        const period = requestedPeriod === 'today' || requestedPeriod === 'week' || requestedPeriod === 'month'
          ? requestedPeriod : null;
        if (route === 'home' && period === null) return invalid();
        if (route === 'year-ahead' && url.searchParams.get('year') !== '2027') return invalid();
        const requestedView = url.searchParams.get('view');
        const chartAreas = route === 'transits' && requestedView === 'areas';
        const view = requestedView === 'sky' || requestedView === 'sade-sati' || requestedView === 'saturn-ahead'
          ? requestedView : null;
        if (route === 'transits' && view === null && !chartAreas) return invalid();
        const category = url.searchParams.get('category');
        if (route === 'brands' && !isBrandCategory(category)) return invalid();
        const babyNames = route === 'baby-names' || nameCheck;
        const requestedProfile = babyNames ? url.searchParams.get('profile') : null;
        if (requestedProfile !== null && uuid(requestedProfile).toLowerCase() !== session.active_profile_id)
          throw new ApiError(404, nameCheck ? 'namesCheckProfile' : 'missing');
        // These reads and actions accept a locale override.
        const lang = locale(url.searchParams.get('lang') || session.locale);
        const ownedProfile = async (id: string | null) => (
          await db.query(
            `SELECT p.id,p.display_name AS name,p.birth_instant,p.relation,p.time_precision AS "timePrecision",
          l.latitude,l.longitude,l.iana_zone AS "timeZone",p.iana_zone AS "birthZone",l.city,l.name_kn,l.name_hi
          FROM profiles p JOIN places l ON l.id=p.place_id
          WHERE p.id=$1 AND p.user_id=$2 AND p.deleted_at IS NULL`,
            [id, session.user_id],
          )
        ).rows[0];
        const profile = await ownedProfile(session.active_profile_id);
        if (requestedProfile !== null && !profile)
          throw new ApiError(404, nameCheck ? 'namesCheckProfile' : 'missing');
        if ((!profile && !(preview && babyNames)) || (!preview && babyNames && profile.relation !== 'child'))
          throw new ApiError(409, 'addProfile');
        const partnerId = route === 'dates' ? url.searchParams.get('partner') : null;
        const partner = partnerId === null ? undefined : await ownedProfile(uuid(partnerId));
        if (partnerId !== null && !partner) throw new ApiError(404, 'missing');
        if (partner?.id === profile.id) return invalid();
        let pair: readonly [typeof profile, typeof profile] | undefined;
        if (route === 'compatibility' && !preview) {
          const matchPartner = url.searchParams.get('partner');
          const a = matchPartner === null ? uuid(url.searchParams.get('a')).toLowerCase() : profile.id;
          const b = uuid(matchPartner ?? url.searchParams.get('b')).toLowerCase();
          const { rows } = await db.query(
            `SELECT p.id,p.display_name AS name,p.birth_instant,p.time_precision AS "timePrecision",
            l.latitude,l.longitude,l.iana_zone AS "timeZone",l.city,l.name_kn,l.name_hi
            FROM profiles p JOIN places l ON l.id=p.place_id
            WHERE p.id=ANY($1::uuid[]) AND p.user_id=$2 AND p.deleted_at IS NULL`,
            [[a, b], session.user_id],
          );
          const first = rows.find((row) => row.id === a);
          const second = rows.find((row) => row.id === b);
          if (!first || !second) throw new ApiError(404, 'missing');
          if (a === b) return invalid();
          pair = [first, second] as const;
        }
        const env =
          settings.environment === 'test'
            ? 'development'
            : settings.environment;
        const flag = await db.query(
          "SELECT key,value FROM feature_flags WHERE environment=$1 AND (key='module.vedic' OR ($2 AND (key IN ('module.western','module.numerology','module.vastu') OR key LIKE 'engine.western.%')))",
          [env, chartAreas || Boolean(pair) || (preview && !babyNames) || route === 'decisions'],
        );
        const moduleEnabled = (key: string) => flag.rows.some(row => row.key === key && row.value === true);
        if (route === 'decisions' && req.method === 'POST' && body.kind === 'house') {
          const approved = await db.query(
            "SELECT rule_key FROM rule_catalogue WHERE state='approved' AND (rule_key LIKE 'vastu.%' OR rule_key LIKE 'numerology.ank-jyotish.%')",
          );
          return json(buildHouseCheck(profile.id, body, lang, {
            vastu: moduleEnabled('module.vastu'), numerology: moduleEnabled('module.numerology'),
            approved: new Set(approved.rows.map(row => row.rule_key)),
          }));
        }
        if (route === 'decisions' && req.method === 'POST' && body.kind === 'city') {
          if (body.profileId !== undefined && body.profileId !== profile.id) return invalid();
          const selection = body.selection;
          if (!selection || typeof selection !== 'object' || Array.isArray(selection)) return invalid();
          const destination = await readPlace(db, undefined, selection as Record<string, unknown>);
          const approved = await db.query("SELECT rule_key FROM rule_catalogue WHERE state='approved' AND rule_key LIKE 'vedic.relocation.%'");
          return async () => json(await buildCityCheck({
            ...profile,
            timeZone: profile.birthZone ?? profile.timeZone,
            birthInstantUtc: profile.birth_instant.toISOString(),
            latitude: Number(profile.latitude),
            longitude: Number(profile.longitude),
          }, {
            id: destination.id,
            city: (lang === 'en' ? destination.city : lang === 'kn' ? destination.name_kn : destination.name_hi) || destination.city,
            latitude: Number(destination.latitude),
            longitude: Number(destination.longitude),
            timeZone: destination.iana_zone,
          }, lang, new Set<string>(approved.rows.map(row => row.rule_key)), moduleEnabled('module.vedic')));
        }
        if (route === 'decisions' && req.method === 'POST' && body.kind === 'name')
          return async () => json(await buildNameDecision(
            { ...profile, birthInstantUtc: profile.birth_instant.toISOString(), timeZone: profile.birthZone,
              latitude: Number(profile.latitude), longitude: Number(profile.longitude) },
            body, lang, moduleEnabled('module.vedic'),
          ));
        const westernFeatures = chartAreas && moduleEnabled('module.western')
          ? flag.rows.filter(row => row.value === true && row.key.startsWith('engine.western.'))
            .map(row => String(row.key)).sort()
          : [];
        if (route === 'decisions') return json(buildDecisions(
          { ...profile, birthInstantUtc: profile.birth_instant.toISOString() },
          moduleEnabled('module.numerology'), settings.environment, req.method === 'POST' ? body : undefined, lang,
        ));
        const approved = await db.query(
          "SELECT rule_key FROM rule_catalogue WHERE state='approved'",
        );
        const enabled = moduleEnabled('module.vedic');
        const aiConsent =
          !preview && !nameCheck && enabled &&
          phrasingPort &&
          (
            await db.query(
              "SELECT granted FROM consents WHERE user_id=$1 AND purpose='ai' ORDER BY recorded_at DESC, granted ASC LIMIT 1",
              [session.user_id],
            )
          ).rows[0]?.granted === true;
        // Release the database session lock before ephemeris and network work.
        const toInput = (row: typeof profile) => ({
          ...row,
          city: (lang === 'en' ? row.city : row['name_' + lang]) || row.city,
          latitude: Number(row.latitude),
          longitude: Number(row.longitude),
          birthInstantUtc: row.birth_instant.toISOString(),
        });
        const approvedRules = new Set<string>(approved.rows.map((r) => r.rule_key));
        if (preview) {
          if (body.permission !== true) throw new ApiError(400, 'permission');
          const date = text(body.local_date);
          const time = body.local_time === undefined ? '12:00' : text(body.local_time);
          const choice = body.disambiguation;
          if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time) ||
            (choice !== undefined && choice !== 'earlier' && choice !== 'later') ||
            (!babyNames && body.local_time === undefined)) return invalid();
          const place = await readPlace(db, undefined, body);
          let birthInstantUtc: string;
          try {
            birthInstantUtc = resolveBirth(date, time, place.iana_zone, choice);
          } catch (error) {
            if (error instanceof RangeError && error.message === 'chooseTime') throw new ApiError(409, 'chooseTime');
            return invalid();
          }
          const person: HomeProfile = {
            id: 'preview', name: '', city: place.city, timeZone: place.iana_zone,
            latitude: Number(place.latitude), longitude: Number(place.longitude),
            birthInstantUtc, timePrecision: body.local_time === undefined ? 'unknown' : 'known',
          };
          const args = [lang, approvedRules, enabled, settings.environment, null] as const;
          if (babyNames) return async () => {
            const result = await buildBabyNames(person, ...args, new Date(), undefined,
              person.timePrecision === 'unknown' ? date : null);
            return json({ feed: result.feed });
          };
          const active = toInput(profile);
          return async () => {
            const result = await buildCompatibility(active, [active, person], ...args, new Date(), undefined, {
              western: moduleEnabled('module.western'), numerology: moduleEnabled('module.numerology'),
            });
            return json({ feed: result.feed });
          };
        }
        const input = toInput(profile);
        if (nameCheck) {
          const reflection = approvedRules.has(babyNameNumerologyRule)
            ? await approvedCopy(db, babyNameNumerologyRule, lang) : null;
          return async () => json(await checkBabyName({ ...input, timeZone: profile.birthZone },
            approvedRules, enabled, settings.environment, body, reflection?.text, lang));
        }
        const homeInterests = route === 'home' ? parseHomeInterests(url.searchParams) : undefined;
        if (homeInterests && period !== 'today') return invalid();
        const family = homeInterests?.area === 'family' || homeInterests?.area === 'study' ? (await db.query(
          `SELECT p.id,p.display_name AS name,p.birth_instant,p.relation,p.time_precision AS "timePrecision",
              l.latitude,l.longitude,l.iana_zone AS "timeZone",p.iana_zone AS "birthZone",l.city,l.name_kn,l.name_hi
            FROM profiles p JOIN places l ON l.id=p.place_id
            WHERE p.user_id=$1 AND p.deleted_at IS NULL ORDER BY p.display_name, p.id`,
          [session.user_id],
        )).rows.map(toInput) : undefined;
        const pin = route === 'panchang' ? url.searchParams.get('pin') : url.searchParams.get('date');
        const phrasing = aiConsent ? phrasingPort : undefined;
        if (ask) {
          const answer = await prepareAsk(pool, db, session, input, body, {
            locale: lang, approved: approvedRules, enabled, environment: settings.environment,
            pin, phrasingPort: phrasing, requestSecret: settings.secret,
          });
          return async () => json(await answer());
        }
        const now = new Date();
        const report = reports ? await prepareReport(db, env, route, url, input, {
          locale: lang, approvedRules, enabled, environment: settings.environment,
          pin, now, phrasingPort: phrasing,
        }) : undefined;
        const build = async () => {
          if (route === 'new-clothes') return json(await buildNewClothes(
            input, lang, approvedRules, enabled, settings.environment,
            url.searchParams.get('day'), pin, now,
          ));
          if (report) return json(await report.answer());
          const args = [lang, approvedRules, enabled, settings.environment, pin, now, phrasing] as const;
          if (pair) {
            const partners = [toInput(pair[0]), toInput(pair[1])] as const;
            return json(await buildCompatibility(input, partners, ...args, {
              western: moduleEnabled('module.western'), numerology: moduleEnabled('module.numerology'),
            }));
          }
          if (route === 'eclipses') return json(await buildEclipses(input, enabled, settings.environment, pin, now));
          if (route === 'panchang-plus') return json(await buildPanchangPlus(input, url.searchParams.get('view'), lang, approvedRules, enabled, settings.environment, pin, now, url.searchParams.get('from')));
          if (route === 'planner-dates')
            return json(await buildPlannerDates(input, url.searchParams.get('activity'),
              url.searchParams.get('from'), lang, approvedRules, enabled, settings.environment, pin, now));
          if (route === 'planner')
            return json(await buildPlanner(input, ...args, { month: url.searchParams.get('month'), day: url.searchParams.get('day') }));
          if (period && route === 'home') {
            const practices = period === 'today' && requestedView === 'practices';
            const home = await buildHome(input, period, lang, approvedRules, enabled, settings.environment,
              pin, now, practices ? undefined : phrasing, homeInterests && {
              ...homeInterests, family, child: input.relation === 'child',
            });
            if (period === 'today' && requestedView === 'ask' && home.feed && input.timePrecision !== 'unknown') {
              const c = catalogue(lang);
              return json({ ...home, feed: { ...home.feed, askSuggestions: [c.askFrameJob, c.askFrameRaise, c.askFrameCalm] } });
            }
            return json(home);
          }
          if (route === 'chart' && requestedView === 'details')
            return json(await buildChartDetails(input, lang, approvedRules, enabled, settings.environment, pin, now));
          if (route === 'chart' && isChartToolView(requestedView))
            return json(await buildChartTool(requestedView, input, lang, approvedRules, enabled, settings.environment, pin, now));
          if (route === 'chart') return json(await buildChart(input, ...args));
          if (route === 'dasha') return json(await buildDasha(input, ...args, url.searchParams.get('system')));
          if (chartAreas) return json(await buildChartAreas(input, lang, approvedRules, enabled, settings.environment, pin, now, {
            westernFeatures,
            western: moduleEnabled('module.western'), numerology: moduleEnabled('module.numerology'),
          }));
          if (route === 'transits' && view) return json(await buildTransits(input, view, ...args));
          if (route === 'brands' && isBrandCategory(category))
            return json(await buildBrands(input, category, ...args, { brand: url.searchParams.get('brand'), birthZone: profile.birthZone }));
          if (babyNames)
            return json(await buildBabyNames({ ...input, timeZone: profile.birthZone }, ...args, url.searchParams.get('due')));
          if (route === 'festivals')
            return json(await buildFestivals(input, url.searchParams.get('month'), enabled,
              settings.environment, pin, now, url.searchParams.get('calendarProfile')));
          if (route === 'dates')
            return json(await buildDates(input, {
              activity: url.searchParams.get('activity'), from: url.searchParams.get('from'),
              to: url.searchParams.get('to'), partner: partner && toInput(partner),
            }, ...args));
          return json(await buildPanchang(input, ...args, true, url.searchParams.get('date')));
        };
        if (route === 'dasha' && url.searchParams.getAll('system').length > 1) return invalid();
        // Active periods can change at any instant within this local day.
        if (homeInterests || route === 'dasha') return build;
        const params = new URLSearchParams(url.searchParams);
        params.delete('lang');
        params.sort();
        if (phrasing && !portIds.has(phrasing)) portIds.set(phrasing, ++nextPortId);
        const localDate = calendarDate({ instantUtc: now.toISOString(), timeZone: input.timeZone });
        const dayEnd = Date.parse(calendarWindow(localDate, 'day', input.timeZone).endUtc);
        const clockSensitive = pin === null && (['panchang', 'panchang-plus', 'eclipses'].includes(route) ||
          (route === 'brands' && params.has('brand')) || (route === 'home' && period === 'today'));
        const expiresAt = clockSensitive ? Math.min(dayEnd, now.getTime() + 5 * 60_000) : dayEnd;
        const key = createHash('sha256').update(JSON.stringify([
          session.user_id, input, partner && toInput(partner), pair?.map(toInput),
          pin ?? localDate, route === 'planner' ? localDate : null,
          lang, route, params.toString(), settings.environment, enabled, report?.numerologyEnabled,
          (chartAreas || pair) && [moduleEnabled('module.western'), moduleEnabled('module.numerology'), westernFeatures],
          [...approvedRules].sort(), phrasing && portIds.get(phrasing),
        ])).digest('hex');
        return async () => new Response(await cachedDaily(key, build, expiresAt), {
          headers: { 'cache-control': 'no-store', 'content-type': 'application/json' },
        });
      }
      if (route === 'support' && req.method === 'POST')
        return json(await receiveSupport(db, session.user_id, body), 201);
      if (route === 'notification-preferences')
        return json(await notificationOptions(db, session.user_id, req.method, body));
      if (route === 'sessions' && req.method === 'GET') {
        const { rows } = await db.query(
          `SELECT id=$2 AS current, expires_at AS expires FROM sessions
           WHERE user_id=$1 AND revoked_at IS NULL AND expires_at>clock_timestamp()
           ORDER BY (id=$2) DESC, expires_at DESC`,
          [session.user_id, session.id],
        );
        return json(rows);
      }
      if (route === 'session' && ['GET', 'PATCH'].includes(req.method)) {
        if (req.method === 'PATCH') {
          session.locale = locale(body.locale);
          await db.query('UPDATE sessions SET locale=$1 WHERE id=$2', [
            session.locale,
            session.id,
          ]);
        }
        return json({
          locale: session.locale,
          active_profile_id: session.active_profile_id,
          ...(['device', 'details'].some(key => url.searchParams.get(key) === '1')
            ? { expires: session.expires_at, method: 'otp' } : {}),
        });
      }
      if (req.method === 'POST' && ['logout', 'logout-all'].includes(route)) {
        if (route === 'logout-all')
          await db.query(
            'UPDATE sessions SET revoked_at=now() WHERE user_id=$1',
            [session.user_id],
          );
        else
          await db.query('UPDATE sessions SET revoked_at=now() WHERE id=$1', [
            session.id,
          ]);
        return json({}, 200, {
          'set-cookie': cookie + '=' + attributes + '; Max-Age=0',
        });
      }
      if (route === 'requests' && req.method === 'POST') {
        const result = await submitAccountRequest(db, session.user_id, body);
        return json(result, 202, body.kind === 'delete' ? {
          'set-cookie': cookie + '=' + attributes + '; Max-Age=0',
        } : undefined);
      }
      if (route === 'consents')
        return json(await consents(db, session.user_id, req.method, body));
      if (segments[0] === 'profiles') {
        const switching =
          segments.length === 3 &&
          segments[2] === 'switch' &&
          req.method === 'POST';
        if (segments.length <= 2 || switching)
          return json(
            await profiles(
              db,
              session.user_id,
              session.id,
              switching ? 'switch' : req.method,
              segments[1],
              body,
              url.searchParams.get('places') === '1',
            ),
          );
      }
      throw new ApiError(404, 'missing');
    });
    const result = typeof response === 'function' ? await response() : response;
    if (!result.headers.has('set-cookie')) result.headers.set('set-cookie', renewal);
    return result;
  } catch (error) {
    const failure =
      error instanceof ApiError ? error : new ApiError(503, 'unavailable');
    return json(
      {
        error: failure.key, message: catalogue(language)[failure.key],
        ...(failure instanceof UnreadableBabyName && failure.character ? { character: failure.character } : {}),
        ...(failure instanceof OtpRateLimitError ? { retry_after_seconds: failure.retryAfterSeconds } : {}),
        ...(failure instanceof AskRateLimitError ? { daily: failure.daily } : {}),
        ...(failure instanceof WrongOtpError ? { remaining: failure.remaining } : {}),
      },
      failure.status,
      {
        ...(failure instanceof OtpRateLimitError ? { 'retry-after': String(failure.retryAfterSeconds) } : {}),
        ...(renewal && failure.status !== 401 ? { 'set-cookie': renewal } : {}),
      },
    );
  }
}
