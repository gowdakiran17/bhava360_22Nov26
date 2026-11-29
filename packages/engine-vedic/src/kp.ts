import { readFileSync } from 'node:fs';
import { birthEpoch, localDayBounds, type EphemerisPort } from '@bhava360/core';
import {
  byBody,
  grahas,
  judge,
  occupied,
  kpMethod,
  testimony,
  validCusps,
  wrap,
  type KpBody,
  type Placement,
} from './kp-method';
import { kpTiming, type KpHorizon } from './kp-timing';
import { birthWindow, type TimePrecision } from './dasha-common';
import { sunriseWeekday } from './panchang';
import { crossing } from './transit-windows';

export interface KpInput {
  instantUtc: string;
  timeZone: string;
  latitude: number;
  longitude: number;
  elevationM?: number;
  number?: number;
  eventCusp?: number;
  horizon?: KpHorizon;
  timePrecision?: TimePrecision;
}
export function computeKp(
  port: EphemerisPort,
  input: KpInput,
  yearDays: number,
) {
  const k = kpMethod(),
    { latitude, longitude, number, timeZone, timePrecision } = input;
  if (
    number !== undefined &&
    (!Number.isInteger(number) || number < 1 || number > k.rows.length)
  )
    throw new RangeError('KP number must be an integer from 1 to 249');
  if (
    !Number.isFinite(latitude) ||
    Math.abs(latitude) >= 90 ||
    !Number.isFinite(longitude) ||
    Math.abs(longitude) > 180
  )
    throw new RangeError('Invalid KP coordinates');
  const event = input.eventCusp;
  if (event !== undefined && (!Number.isInteger(event) || !k.groups[event]))
    throw new RangeError('Invalid event cusp');
  if (input.horizon && !event)
    throw new RangeError('Timing requires an event cusp');
  const { epoch, bounds } = timePrecision
    ? birthWindow({
        birthInstantUtc: input.instantUtc,
        timeZone,
        timePrecision,
      })
    : { epoch: birthEpoch(input.instantUtc, timeZone, 'known'), bounds: [] };
  const jd = epoch.jdUt;
  const pos = (g: KpBody, t: number) => {
    const node = g === 'rahu' || g === 'ketu';
    const p = port.longitude(t, node ? 'trueNode' : g, 'krishnamurti');
    return {
      ...p,
      longitude: g === 'ketu' ? wrap(p.longitude + 180) : p.longitude,
    };
  };
  const positions = byBody((g) => k.lookup(pos(g, jd).longitude));
  const observed = byBody((g) => {
    const center = positions[g],
      samples = [center];
    if (bounds.length) {
      for (const t of bounds) samples.push(k.lookup(pos(g, t).longitude));
      const [a, b] = bounds;
      if (pos(g, a).speed < 0 !== pos(g, b).speed < 0) {
        const t = crossing(
          a,
          b,
          (t) => pos(g, t).speed < 0 === pos(g, b).speed < 0,
        );
        samples.push(k.lookup(pos(g, t).longitude));
      }
    }
    const stable = (key: 'sign' | 'star' | 'subLord' | 'subSubLord') =>
      samples.every((p) => p[key] === center[key]);
    const sign = stable('sign'),
      star = stable('star'),
      sub = star && stable('subLord');
    return {
      longitude: center.longitude,
      sign: sign ? center.sign : null,
      signLord: sign ? center.signLord : null,
      star: star ? center.star : null,
      starLord: star ? center.starLord : null,
      subLord: sub ? center.subLord : null,
      subSubLord: sub && stable('subSubLord') ? center.subSubLord : null,
    };
  });
  const target =
    number === undefined ? undefined : k.rows[number - 1].start_arcsec / 3600;
  const frame = port.kpPlacidus(jd, latitude, longitude, target);
  const full =
    !timePrecision || timePrecision === 'known' || timePrecision === 'exact';
  const valid = frame !== null && validCusps(frame.cusps);
  const boundaryFrames =
    full && valid
      ? bounds.map((t) => ({
          t,
          frame: port.kpPlacidus(t, latitude, longitude, target),
        }))
      : [];
  const stableFrame =
    full &&
    valid &&
    boundaryFrames.every(
      ({ frame: other }) =>
        other &&
        validCusps(other.cusps) &&
        other.cusps.every(
          (x, i) => k.lookup(x).number === k.lookup(frame.cusps[i]).number,
        ),
    );
  const cusps = stableFrame ? frame.cusps.map(k.lookup) : null;
  const stableOccupants =
    cusps &&
    grahas.every(
      (g) =>
        observed[g].subLord &&
        observed[g].signLord &&
        boundaryFrames.every(
          ({ t, frame: other }) =>
            other &&
            occupied(other.cusps, pos(g, t).longitude) ===
              occupied(frame!.cusps, positions[g].longitude),
        ),
    );
  const chains = cusps && stableOccupants ? testimony(positions, cusps) : null;
  const solarDay = (delta: number) => {
    const day = localDayBounds(epoch.utc, timeZone, delta),
      rise = port.riseSet(
        day.start,
        'sun',
        'rise',
        latitude,
        longitude,
        input.elevationM ?? 0,
      );
    return {
      weekday: day.weekday,
      sunrise:
        rise !== null && rise >= day.start && rise < day.end ? rise : null,
    };
  };
  const weekday = sunriseWeekday(jd, solarDay(0), solarDay(-1));
  // The actual eastern ascendant is independent of a numbered ARMC. If it
  // cannot be solved, retain the planetary roles even at a polar location.
  function actualAsc(t: number) {
    try {
      return k.lookup(port.ascendant(t, latitude, longitude, 'krishnamurti'));
    } catch (error) {
      if (error instanceof RangeError) return null;
      throw error;
    }
  }
  const asc = full ? actualAsc(jd) : null;
  const edges = asc ? bounds.map(actualAsc) : [];
  const roles: Record<string, KpBody | null> = {
    weekday_lord: weekday === null ? null : k.policy.weekday_lords[weekday],
    moon_sign_lord: observed.moon.signLord,
    moon_star_lord: observed.moon.starLord,
    ascendant_sign_lord:
      asc && edges.every((p) => p?.sign === asc.sign) ? asc.signLord : null,
    ascendant_star_lord:
      asc && edges.every((p) => p?.star === asc.star) ? asc.starLord : null,
  };
  const ruling = Object.values(roles).filter((g): g is KpBody => g !== null);
  const repeated = grahas.filter(
    (g) => ruling.filter((v) => v === g).length >= 2,
  );
  const judgments = Object.entries(k.groups).map(([n, group]) => {
    const i = Number(n),
      actor = cusps?.[i - 1].subLord,
      links = actor && chains ? chains[actor].houses : null;
    const outcome = judge(group, links);
    return {
      cusp: i,
      event: group.event,
      actor,
      outcome,
      support: links?.filter((h) => group.houses.includes(h)) ?? null,
      denial: links?.filter((h) => group.negating_houses.includes(h)) ?? null,
      rulingSignificators: chains
        ? [
            ...new Set(
              ruling.filter((g) =>
                chains[g].houses.some((h) => group.houses.includes(h)),
              ),
            ),
          ]
        : [],
      windows:
        event === i && input.horizon && cusps && chains && ruling.length === 5
          ? kpTiming(
              port,
              jd,
              positions,
              cusps[i - 1],
              group,
              outcome,
              chains,
              ruling,
              input.horizon,
              yearDays,
            )
          : [],
    };
  });
  return {
    admin: {
      convention: {
        profile: 'kp-placidus-v1',
        siderealMode: 5,
        ayanamsa: 'krishnamurti',
        node: 'true',
        houseSystem: 'placidus',
        yearDays,
      },
      instantUtc: epoch.utc,
      number,
      planets: observed,
      cusps,
      armc: cusps ? frame?.armc : null,
      offset: frame?.offset ?? null,
      significators: chains,
      roles,
      repeated,
      judgments,
      horaryAvailable: number !== undefined && chains !== null,
    },
  };
}
type Locale = 'en' | 'kn' | 'hi';
export function projectKp(
  result: ReturnType<typeof computeKp>,
  cusp: number,
  locale: Locale,
  approved: ReadonlySet<string>,
) {
  const outcome = result.admin.judgments.find((j) => j.cusp === cusp)?.outcome;
  if (!outcome || !['en', 'kn', 'hi'].includes(locale)) return null;
  const id =
    'kp.judgement.' +
    (outcome === 'unknown' && !result.admin.cusps
      ? 'cusp-unavailable'
      : outcome);
  const entry = kpMethod().rules[id];
  if (!entry || !approved.has(id)) return null;
  const bundle = (file: string) =>
    JSON.parse(
      readFileSync(
        new URL(
          '../../../kb/dist-json/public/' + file + '.json',
          import.meta.url,
        ),
        'utf8',
      ),
    );
  const key = bundle('kp').readings[entry.public_key]?.user_text,
    text = bundle('locales/' + locale).messages[key];
  return typeof text === 'string' ? { user_text: text } : null;
}
