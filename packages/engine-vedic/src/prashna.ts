import { computeKp, projectKp } from './kp';
import { readFileSync } from 'node:fs';
import {
  birthEpoch,
  localDayBounds,
  localScheduleTime,
  resolveBirth,
  utcAtJulianDay,
  type ClassicalPlanet as Planet,
  type EphemerisPort,
} from '@bhava360/core';
import type { Catalogue } from './catalogue';
import type { VedicFacts, VedicInput } from './index';
import {
  defaults,
  mod,
  planets,
  resource,
  strengthChart,
} from './strength-chart';
import {
  contact,
  questionMotion,
  transferWitness,
  type AspectTable,
} from './prashna-aspects';

type Locale = 'en' | 'kn' | 'hi';
type Category =
  | 'job'
  | 'marriage'
  | 'property'
  | 'travel'
  | 'lost-item'
  | 'exam'
  | 'return-person'
  | 'health'
  | 'litigation'
  | 'partnership'
  | 'journey';
export interface PrashnaInput {
  category: Category;
  intent?: string;
  number?: number;
  method?: 'standard' | 'kp-number' | 'kerala';
  trip?: 'short' | 'long';
  place: { latitude: number; longitude: number; timeZone: string };
  accepted:
    | { utc: string }
    | { date: string; time: string; offset?: string; fold?: 0 | 1 };
  horizonDays: number;
  historyDays?: number;
  observedSign?: number;
  heaps?: readonly number[];
}
function moment(accepted: PrashnaInput['accepted'], zone: string) {
  if ('utc' in accepted) return birthEpoch(accepted.utc, zone, 'known').utc;
  const { date, time, offset, fold } = accepted;
  if (
    !/^\d{4}-\d\d-\d\d$/.test(date) ||
    !/^\d\d:\d\d(:\d\d(\.\d{1,9})?)?$/.test(time) ||
    (fold !== undefined && fold !== 0 && fold !== 1)
  )
    throw new RangeError('Invalid civil input');
  if (offset !== undefined) {
    const candidates =
      fold === undefined
        ? (['earlier', 'later'] as const)
        : ([fold === 0 ? 'earlier' : 'later'] as const);
    for (const side of candidates) {
      const utc = resolveBirth(date, time, zone, side);
      if (
        localScheduleTime(utc, zone).endsWith(offset) &&
        /^[+-]\d\d:\d\d$/.test(offset)
      )
        return utc;
    }
    throw new RangeError('Invalid offset for place');
  }
  return resolveBirth(
    date,
    time,
    zone,
    fold === undefined ? undefined : fold === 0 ? 'earlier' : 'later',
  );
}
const locales = ['en', 'kn', 'hi'] as const;
type Text = Record<Locale, string>;
const own = <T>(map: Record<string, T>, key: string) =>
  Object.hasOwn(map, key) ? map[key] : undefined;
// Bundles are versioned with the engine and immutable for this process.
const bundles = new Map<string, ReturnType<typeof JSON.parse>>();
function bundle(path: string) {
  if (!bundles.has(path))
    bundles.set(
      path,
      JSON.parse(
        readFileSync(
          new URL('../../../kb/dist-json/' + path + '.json', import.meta.url),
          'utf8',
        ),
      ),
    );
  return bundles.get(path);
}
export function computePrashna(
  port: EphemerisPort,
  kb: Catalogue,
  chart: (input: VedicInput) => VedicFacts,
  input: PrashnaInput,
  admin: boolean,
) {
  const q = resource(kb, 'prashna/questions'),
    j = resource(kb, 'prashna/judgment');
  const core: AspectTable = resource(kb, 'tajika/aspects');
  const intent = (input.intent ?? '')
    .trim()
    .toLowerCase()
    .replaceAll('’', "'")
    .replace(/\s+/g, ' ')
    .replace(/\?+$/, '');
  const fixed = own<string>(q.fixed_intent_aliases, intent) ?? intent;
  const topic =
    own<string>(q.intent_overrides, intent) ??
    own<string>(q.aliases, input.category) ??
    input.category;
  const boundary =
    own<string>(q.fixed_intent_redirects, fixed) ??
    own<string>(q.public_referrals, intent) ??
    own<string>(q.public_referrals, topic) ??
    own<string>(q.public_referrals, input.category);
  if (boundary) {
    // Shared localized responses are copy only. All routing methods come from the Vedic export.
    const shared = bundle('admin/catalog');
    const message: Text =
      shared.resources['shared/boundaries/responses.yaml'].messages[boundary];
    return {
      status: 'referral',
      message,
      supportFlow: boundary === 'immediate-support',
    } as const;
  }
  if (q.unsupported_intents.includes(intent) || !Object.hasOwn(q.route, topic))
    return { status: 'unsupported' } as const;
  if (
    input.method === 'kp-number' &&
    (typeof input.number !== 'number' ||
      !Number.isInteger(input.number) ||
      input.number < 1 ||
      input.number > 249)
  )
    return { status: 'invalid-number' } as const;
  if (input.method === 'kerala' && !admin)
    return { status: 'unavailable' } as const;
  const route = q.route[topic];
  const primary: number =
    topic === 'travel'
      ? own<number>(q.travel_primary, input.trip ?? '')
      : route.primary;
  const missing = { status: 'insufficient-evidence' } as const;
  if (!primary) return missing;
  const { place } = input;
  let utc: string;
  try {
    if (
      !place ||
      !Number.isFinite(place.latitude) ||
      Math.abs(place.latitude) >= 90 ||
      !Number.isFinite(place.longitude) ||
      Math.abs(place.longitude) > 180
    )
      throw new RangeError();
    utc = moment(input.accepted, place.timeZone);
    birthEpoch(utc, place.timeZone, 'known');
  } catch {
    return { status: 'unresolved' } as const;
  }
  const horizon = input.horizonDays,
    history = input.historyDays ?? 0;
  if (
    !Number.isFinite(horizon) ||
    horizon <= 0 ||
    !Number.isFinite(history) ||
    history < 0
  )
    return missing;
  if (input.method === 'kp-number') {
    const result = computeKp(
      port,
      {
        ...place,
        instantUtc: utc,
        number: input.number,
        eventCusp: primary,
        horizon: {
          startUtc: utc,
          endUtc: utcAtJulianDay(
            birthEpoch(utc, place.timeZone, 'known').jdUt + horizon,
          ),
        },
      },
      Number(kb.periods.year_days[kb.periods.default_year]),
    );
    return { status: 'kp-number', result, eventCusp: primary } as const;
  }
  const rulers: Planet[] = q.rulers_from_aries;
  try {
    const f = chart({
      ...place,
      birthInstantUtc: utc,
      timePrecision: 'known',
      nodeType: 'mean',
    });
    if (
      !f.lagna ||
      !Number.isFinite(f.lagna.longitude) ||
      planets.some(
        (g) =>
          !Number.isFinite(f.grahas[g]?.longitude) ||
          !Number.isFinite(f.grahas[g]?.speed),
      )
    )
      return missing;
    const rising = f.lagna.sign - 1,
      lord = rulers[rising],
      target = rulers[mod(rising + primary - 1, 12)];
    const convention = {
      profile: j.profile as string,
      ...f.convention,
      orbRule: 'inclusive-arithmetic-mean',
    };
    const common = {
      convention,
      verification: 'unverified' as const,
      utc,
      local: localScheduleTime(utc, place.timeZone),
      weekday: localDayBounds(utc, place.timeZone).weekday,
      lagna: rising + 1,
    };
    if (input.method === 'kerala') {
      const sign = input.observedSign,
        heaps = input.heaps;
      return {
        status: 'admin-study',
        admin: {
          ...common,
          arudha:
            sign && Number.isInteger(sign) && sign >= 1 && sign <= 12
              ? { sign, lord: rulers[sign - 1] }
              : null,
          ashtamangala:
            heaps?.length === 3 &&
            heaps.every((n) => Number.isSafeInteger(n) && n > 0)
              ? heaps.map((n) => 1 + ((n - 1) % 8))
              : null,
        },
      } as const;
    }
    if (input.method !== undefined && input.method !== 'standard')
      return { status: 'unsupported' } as const;
    const sc = strengthChart(kb, f, defaults),
      jd = f.julianDayUt;
    const verified = questionMotion(port, jd, core);
    const signals = new Set<string>(),
      reasons = new Set<string>(),
      dates: number[] = [];
    const pairs = [];
    let conjunctionTone: string | null = null;
    for (const actor of new Set<Planet>([lord, 'moon'])) {
      if (actor === target) continue;
      const hit = contact(core, f.grahas, actor, target);
      pairs.push({ actor, target, contact: hit });
      if (!hit || (hit.state !== 'applying' && hit.state !== 'exact')) continue;
      let signal = core.angles[hit.angle];
      if (hit.angle === 0 && hit.state === 'applying') {
        signal = 'support';
        conjunctionTone =
          j.conjunction.tone_by_topic_lord[
            sc.benefic[target] ? 'benefic' : 'malefic'
          ];
      }
      if (signal === 'context') continue;
      signals.add(signal);
      reasons.add((actor === lord ? 'querent' : 'moon') + '-' + signal);
      if (hit.state === 'applying') {
        const t = verified(hit, horizon);
        if (t !== null) dates.push(t);
      }
    }
    if (history > 0)
      for (const bridge of planets) {
        const kind = transferWitness(
          core,
          f.grahas,
          lord,
          target,
          bridge,
          verified,
          horizon,
          history,
        );
        if (kind) {
          signals.add('support');
          reasons.add(kind);
        }
      }
    if (topic === 'lost-item' && sc.sign[target] === rising) {
      signals.add('support');
      reasons.add('recovery-context');
    }
    if (
      lord !== target &&
      signals.size &&
      rulers[sc.sign[lord]] === target &&
      rulers[sc.sign[target]] === lord
    )
      reasons.add('reception');
    const leaning: string =
      j.leaning[
        signals.size === 2
          ? 'both'
          : signals.has('support')
            ? 'support_only'
            : signals.has('friction')
              ? 'friction_only'
              : 'neither'
      ];
    const solved =
      dates.length && signals.size === 1 && sc.rising !== null
        ? utcAtJulianDay(Math.min(...dates))
        : null;
    const reviewDate = solved
      ? localDayBounds(solved, place.timeZone).date
      : null;
    const d9 = f.vargas.D9.positions;
    const capacity = (g: Planet) => ({
      dignity: sc.labels[g],
      combust: sc.combust[g],
      navamsha: d9[g].interpretationSign,
      navamshaDignity:
        d9[g].interpretationSign === null
          ? null
          : sc.label(g, d9[g].sign - 1, mod(sc.lon[g] * 9, 30)),
    });
    const labelKey: string = kb.rules['vedic.prashna.' + leaning].public_key;
    return {
      status: 'reading',
      admin: {
        ...common,
        primary,
        context: route.context as number[],
        lord,
        target,
        pairs,
        leaning,
        conjunctionTone,
        reasons: [...reasons],
        solved,
        lagnaD9: d9.lagna?.interpretationSign ?? null,
        lagnaLord: capacity(lord),
        moon: capacity('moon'),
        moonPhase: sc.phase,
      },
      copy: {
        labelKey,
        reasons: [...reasons].map((r) => j.reason_copy[r] as Text),
        reviewDate,
        required: [
          route.entry as string,
          'vedic.prashna.' + leaning,
          ...(solved ? ['vedic.prashna.timing'] : []),
        ],
      },
    } as const;
  } catch (error) {
    if (error instanceof RangeError) return missing;
    throw error;
  }
}
export function projectPrashna(
  result: ReturnType<typeof computePrashna>,
  locale: Locale,
  approved: ReadonlySet<string>,
) {
  if (!locales.includes(locale)) return null;
  if (result.status === 'kp-number')
    return approved.has('vedic.prashna.kp-horary')
      ? projectKp(result.result, result.eventCusp, locale, approved)
      : null;
  if (result.status === 'referral') return { message: result.message[locale] };
  if (
    result.status !== 'reading' ||
    !result.copy.required.every((id) => approved.has(id))
  )
    return null;
  const key = bundle('public/vedic').readings[result.copy.labelKey]?.user_text;
  const leaning = bundle('public/locales/' + locale).messages[key];
  if (typeof leaning !== 'string') return null;
  return {
    leaning,
    reason_copy: result.copy.reasons.map((r) => r[locale]),
    reviewDate: result.copy.reviewDate,
  };
}
